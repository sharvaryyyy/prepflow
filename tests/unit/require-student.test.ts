import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockGetUser,
  mockSelectMaybeSingle,
  mockEnsureSingle,
  mockCookiesGetAll,
  mockRedirect,
  mockCache,
} = vi.hoisted(() => {
  const getUser = vi.fn();
  const selectMaybeSingle = vi.fn();
  const ensureSingle = vi.fn();
  const cookiesGetAll = vi.fn(
    (): Array<{ name: string; value: string }> => []
  );
  const cache = vi.fn(<T extends (...args: never[]) => unknown>(fn: T) => fn);
  const redirect = vi.fn((url: string) => {
    const error = new Error(`NEXT_REDIRECT:${url}`) as Error & {
      digest: string;
    };
    error.digest = `NEXT_REDIRECT;replace;${url};307;`;
    throw error;
  });

  return {
    mockGetUser: getUser,
    mockSelectMaybeSingle: selectMaybeSingle,
    mockEnsureSingle: ensureSingle,
    mockCookiesGetAll: cookiesGetAll,
    mockRedirect: redirect,
    mockCache: cache,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    cache: mockCache,
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: mockCookiesGetAll,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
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

import {
  requireStudent,
  requireStudentOrRedirect,
} from "@/modules/onboarding/require-student";

describe("requireStudent and requireStudentOrRedirect", () => {
  const cacheCallsAtLoad = mockCache.mock.calls.length;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCookiesGetAll.mockReturnValue([]);
  });

  test("wraps per-request lookup in React.cache", () => {
    expect(cacheCallsAtLoad).toBe(1);
  });

  test("returns SERVICE_UNAVAILABLE when getUser returns 5xx or AuthRetryableFetchError", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 503, name: "AuthRetryableFetchError", message: "fetch failed" },
    });

    const result = await requireStudent();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 500, message: "internal error" },
    });
    await expect(requireStudentOrRedirect("/workspace")).rejects.toThrow(
      "Something went wrong on our side. Try again."
    );
  });

  test("redirects EMAIL_UNCONFIRMED with email and next", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: null,
        },
      },
      error: null,
    });

    await expect(requireStudentOrRedirect("/workspace")).rejects.toThrow(
      "NEXT_REDIRECT:/login?error=unconfirmed&next=%2Fworkspace&email=aarav%40college.edu"
    );
  });

  test("redirects UNAUTHORIZED with reason=session_ended when auth cookie exists", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 401, message: "invalid jwt" },
    });
    mockCookiesGetAll.mockReturnValueOnce([
      { name: "sb-proj-auth-token", value: "expired" },
    ]);

    await expect(requireStudentOrRedirect("/workspace")).rejects.toThrow(
      "NEXT_REDIRECT:/login?next=%2Fworkspace&reason=session_ended"
    );
  });

  test("self-heals missing Student row via ensure_student()", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
      error: null,
    });
    mockSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockEnsureSingle.mockResolvedValueOnce({
      data: {
        id: "u1",
        display_name: "Aarav",
        status: "onboarding",
        timezone: "Asia/Kolkata",
        timezone_captured_at: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    const authStudent = await requireStudentOrRedirect("/workspace");
    expect(authStudent.student.display_name).toBe("Aarav");
  });

  test("returns existing student row with timezone and timezone_captured_at", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
      error: null,
    });
    const existingRow = {
      id: "u1",
      display_name: "Aarav",
      status: "onboarding",
      timezone: "America/New_York",
      timezone_captured_at: "2026-12-16T00:00:00Z",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: existingRow,
      error: null,
    });

    const result = await requireStudent();
    expect(result).toEqual({
      ok: true,
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
        student: existingRow,
      },
    });
    expect(mockEnsureSingle).not.toHaveBeenCalled();
  });

  test("maps HTTP 429 rate limits on getUser to SERVICE_UNAVAILABLE instead of UNAUTHORIZED", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 429, code: "over_request_rate_limit", message: "Too many requests" },
    });

    const result = await requireStudent();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("SERVICE_UNAVAILABLE");
    }
  });

  test("returns SERVICE_UNAVAILABLE when students select fails or ensure_student fails/returns null", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
      error: null,
    });

    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "permission denied" },
    });
    const selectFailed = await requireStudent();
    expect(selectFailed.ok).toBe(false);
    if (!selectFailed.ok) {
      expect(selectFailed.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    mockSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockEnsureSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "rpc failed" },
    });
    const ensureFailed = await requireStudent();
    expect(ensureFailed.ok).toBe(false);
    if (!ensureFailed.ok) {
      expect(ensureFailed.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    mockSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockEnsureSingle.mockResolvedValueOnce({ data: null, error: null });
    const ensureNull = await requireStudent();
    expect(ensureNull.ok).toBe(false);
    if (!ensureNull.ok) {
      expect(ensureNull.error.code).toBe("SERVICE_UNAVAILABLE");
    }
  });
});
