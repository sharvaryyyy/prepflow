import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockGetUser,
  mockSelectMaybeSingle,
  mockEnsureSingle,
  mockAuditInsert,
} = vi.hoisted(() => {
  const getUser = vi.fn();
  const selectMaybeSingle = vi.fn();
  const ensureSingle = vi.fn();
  const auditInsert = vi.fn();

  return {
    mockGetUser: getUser,
    mockSelectMaybeSingle: selectMaybeSingle,
    mockEnsureSingle: ensureSingle,
    mockAuditInsert: auditInsert,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [],
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockSelectMaybeSingle,
        }),
      }),
    }),
    rpc: () => ({
      single: mockEnsureSingle,
    }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      insert: mockAuditInsert,
    }),
  }),
}));

import { getStudentById } from "@/modules/onboarding/student-queries";

const STUDENT_A = {
  id: "11111111-1111-1111-1111-111111111111",
  display_name: "Aarav",
  status: "onboarding" as const,
  timezone: "Asia/Kolkata",
  timezone_captured_at: null,
  created_at: "2026-12-14T00:00:00Z",
  updated_at: "2026-12-14T00:00:00Z",
};

const STUDENT_B_ID = "22222222-2222-2222-2222-222222222222";

describe("getStudentById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditInsert.mockResolvedValue({ error: null });
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: STUDENT_A.id,
          email: "aarav@college.edu",
          email_confirmed_at: "2026-12-14T00:00:00Z",
        },
      },
      error: null,
    });
  });

  test("returns student and writes zero audit rows for own-student read", async () => {
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: STUDENT_A,
      error: null,
    });

    const result = await getStudentById(STUDENT_A.id);

    expect(result).toEqual({ ok: true, data: STUDENT_A });
    expect(mockAuditInsert).not.toHaveBeenCalled();
  });

  test("heals missing student row via ensure_student() on own-student read", async () => {
    mockSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockEnsureSingle.mockResolvedValueOnce({ data: STUDENT_A, error: null });

    const result = await getStudentById(STUDENT_A.id);

    expect(result).toEqual({ ok: true, data: STUDENT_A });
    expect(mockAuditInsert).not.toHaveBeenCalled();
  });

  test("returns FORBIDDEN with no data and inserts authz_denied on cross-student read", async () => {
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: STUDENT_A,
      error: null,
    });

    const result = await getStudentById(STUDENT_B_ID);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockAuditInsert).toHaveBeenCalledTimes(1);
    expect(mockAuditInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A.id,
      resource_type: "student",
      resource_id: STUDENT_B_ID,
      metadata: {},
    });
  });

  test("still returns FORBIDDEN when audit write fails on cross-student read", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: STUDENT_A,
      error: null,
    });
    mockAuditInsert.mockResolvedValueOnce({
      error: { message: "audit failure" },
    });

    const result = await getStudentById(STUDENT_B_ID);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  test("returns student when passed uppercase UUID for own-student read", async () => {
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: STUDENT_A,
      error: null,
    });

    const result = await getStudentById(STUDENT_A.id.toUpperCase());

    expect(result).toEqual({ ok: true, data: STUDENT_A });
    expect(mockAuditInsert).not.toHaveBeenCalled();
  });

  test("handles non-string studentId without throwing and records FORBIDDEN", async () => {
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: STUDENT_A,
      error: null,
    });

    const result = await getStudentById(null as unknown as string);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockAuditInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A.id,
      resource_type: "student",
      resource_id: "(empty)",
      metadata: {},
    });
  });

  test("propagates auth error without writing audit rows when unauthenticated, unconfirmed, or unavailable", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 401, message: "invalid jwt" },
    });

    const unauthResult = await getStudentById(STUDENT_B_ID);
    expect(unauthResult.ok).toBe(false);
    if (!unauthResult.ok) {
      expect(unauthResult.error.code).toBe("UNAUTHORIZED");
    }

    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: STUDENT_A.id,
          email: "aarav@college.edu",
          email_confirmed_at: null,
        },
      },
      error: null,
    });

    const unconfirmedResult = await getStudentById(STUDENT_B_ID);
    expect(unconfirmedResult.ok).toBe(false);
    if (!unconfirmedResult.ok) {
      expect(unconfirmedResult.error.code).toBe("EMAIL_UNCONFIRMED");
    }

    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: {
        status: 503,
        name: "AuthRetryableFetchError",
        message: "fetch failed",
      },
    });

    const unavailableResult = await getStudentById(STUDENT_B_ID);
    expect(unavailableResult.ok).toBe(false);
    if (!unavailableResult.ok) {
      expect(unavailableResult.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    expect(mockAuditInsert).not.toHaveBeenCalled();
  });
});
