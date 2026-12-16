import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockRequireStudent,
  mockRpc,
  mockTargetGoalSelectMaybeSingle,
  mockAuditInsert,
} = vi.hoisted(() => {
  const requireStudent = vi.fn();
  const rpc = vi.fn();
  const targetGoalSelectMaybeSingle = vi.fn();
  const auditInsert = vi.fn();

  return {
    mockRequireStudent: requireStudent,
    mockRpc: rpc,
    mockTargetGoalSelectMaybeSingle: targetGoalSelectMaybeSingle,
    mockAuditInsert: auditInsert,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudent: mockRequireStudent,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mockRpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockTargetGoalSelectMaybeSingle,
        }),
      }),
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

import {
  getActiveTargetGoal,
  getTargetGoalById,
  saveTargetGoal,
} from "@/modules/onboarding/goal";
import {
  formatTargetDate,
  getTodayInTimezone,
  isValidIanaTimezone,
  normalizeTimezone,
  validateRoleTrack,
  validateTargetGoalInput,
} from "@/modules/onboarding/validation";

const STUDENT_A_ID = "11111111-1111-1111-1111-111111111111";
const STUDENT_B_ID = "22222222-2222-2222-2222-222222222222";
const GOAL_A_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const GOAL_B_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

function makeStudent(overrides?: Partial<{
  timezone: string;
  timezone_captured_at: string | null;
}>) {
  return {
    id: STUDENT_A_ID,
    display_name: "Aarav",
    status: "onboarding" as const,
    timezone: overrides?.timezone ?? "Asia/Kolkata",
    timezone_captured_at:
      overrides && "timezone_captured_at" in overrides
        ? (overrides.timezone_captured_at ?? null)
        : null,
    created_at: "2026-12-16T00:00:00Z",
    updated_at: "2026-12-16T00:00:00Z",
  };
}

describe("TargetGoal validation and timezone helpers", () => {
  test("validates IANA timezones and falls back to Asia/Kolkata on invalid values", () => {
    expect(isValidIanaTimezone("Asia/Kolkata")).toBe(true);
    expect(isValidIanaTimezone("America/New_York")).toBe(true);
    expect(isValidIanaTimezone("UTC")).toBe(true);

    expect(isValidIanaTimezone("")).toBe(false);
    expect(isValidIanaTimezone("   ")).toBe(false);
    expect(isValidIanaTimezone("Mars/Olympus")).toBe(false);
    expect(isValidIanaTimezone("localtime")).toBe(false);

    expect(normalizeTimezone("Europe/London")).toBe("Europe/London");
    expect(normalizeTimezone("bad/timezone")).toBe("Asia/Kolkata");
    expect(normalizeTimezone(null)).toBe("Asia/Kolkata");
  });

  test("evaluates future target_date relative to student timezone", () => {
    // 2026-12-16T20:00:00Z is Dec 16 in New York, Dec 17 in Kolkata.
    const instant = new Date("2026-12-16T20:00:00Z");
    expect(getTodayInTimezone("America/New_York", instant)).toBe("2026-12-16");
    expect(getTodayInTimezone("Asia/Kolkata", instant)).toBe("2026-12-17");

    const nyResult = validateTargetGoalInput(
      {
        targetTier: "faang_big_tech",
        targetDate: "2026-12-17",
      },
      "America/New_York",
      instant
    );
    expect(nyResult.ok).toBe(true);

    const istResult = validateTargetGoalInput(
      {
        targetTier: "faang_big_tech",
        targetDate: "2026-12-17",
      },
      "Asia/Kolkata",
      instant
    );
    expect(istResult).toEqual({
      ok: false,
      fieldErrors: {
        targetDate: "Choose a date after today.",
      },
    });
  });

  test("rejects non-swe_tech role track, invalid tier, >200 char companies, and invalid calendar dates", () => {
    const invalid = validateTargetGoalInput(
      {
        roleTrack: "non_tech",
        targetTier: "unknown_tier",
        targetCompanies: "a".repeat(201),
        targetDate: "2026-02-30",
      },
      "Asia/Kolkata",
      new Date("2026-12-16T00:00:00Z")
    );

    expect(invalid).toEqual({
      ok: false,
      fieldErrors: {
        roleTrack: "PrepFlow v1 supports SWE and tech tracks only.",
        targetTier: "Choose your target tier.",
        targetCompanies: "Target companies must be 200 characters or fewer.",
        targetDate: "Enter a valid target date.",
      },
    });

    expect(formatTargetDate("2027-06-15")).toBe("Jun 15, 2027");
    expect(validateRoleTrack(123 as unknown as string)).toBe(
      "PrepFlow v1 supports SWE and tech tracks only."
    );
  });
});

describe("TargetGoal server queries and save helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditInsert.mockResolvedValue({ error: null });
    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: {
        user: { id: STUDENT_A_ID, email: "aarav@college.edu" },
        student: makeStudent(),
      },
    });
  });

  test("getActiveTargetGoal returns RPC result or null and propagates auth/DB errors", async () => {
    const activeGoal = {
      id: GOAL_A_ID,
      student_id: STUDENT_A_ID,
      role_track: "swe_tech",
      target_tier: "product_startups",
      target_companies: "Razorpay",
      target_date: "2027-06-15",
      status: "active",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };

    mockRpc.mockReturnValueOnce({
      maybeSingle: vi.fn().mockResolvedValueOnce({ data: activeGoal, error: null }),
    });
    const found = await getActiveTargetGoal();
    expect(found).toEqual({ ok: true, data: activeGoal });
    expect(mockRpc).toHaveBeenCalledWith("get_active_target_goal");

    mockRpc.mockReturnValueOnce({
      maybeSingle: vi.fn().mockResolvedValueOnce({ data: null, error: null }),
    });
    const empty = await getActiveTargetGoal();
    expect(empty).toEqual({ ok: true, data: null });

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockReturnValueOnce({
      maybeSingle: vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: { message: "db down" } }),
    });
    const failed = await getActiveTargetGoal();
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    errSpy.mockRestore();
  });

  test("getTargetGoalById enforces ownership, logs authz_denied on cross-student/missing read, and tolerates audit failure", async () => {
    const ownGoal = {
      id: GOAL_A_ID,
      student_id: STUDENT_A_ID,
      role_track: "swe_tech",
      target_tier: "faang_big_tech",
      target_companies: "",
      target_date: "2027-06-15",
      status: "active",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };

    mockRpc.mockResolvedValueOnce({ data: 0, error: null });
    mockTargetGoalSelectMaybeSingle.mockResolvedValueOnce({
      data: ownGoal,
      error: null,
    });
    const ownResult = await getTargetGoalById(GOAL_A_ID);
    expect(ownResult).toEqual({ ok: true, data: ownGoal });
    expect(mockRpc).toHaveBeenCalledWith("expire_elapsed_target_goals");
    expect(mockAuditInsert).not.toHaveBeenCalled();

    // Cross-student read (RLS returns null) logs authz_denied and returns FORBIDDEN.
    mockRpc.mockResolvedValueOnce({ data: 0, error: null });
    mockTargetGoalSelectMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });
    const crossResult = await getTargetGoalById(GOAL_B_ID);
    expect(crossResult).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockAuditInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "target_goal",
      resource_id: GOAL_B_ID,
      metadata: {},
    });

    // Even if audit write fails, FORBIDDEN is still returned.
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockAuditInsert.mockResolvedValueOnce({ error: { message: "audit down" } });
    mockRpc.mockResolvedValueOnce({ data: 0, error: null });
    mockTargetGoalSelectMaybeSingle.mockResolvedValueOnce({
      data: { ...ownGoal, id: GOAL_B_ID, student_id: STUDENT_B_ID },
      error: null,
    });
    const auditFailResult = await getTargetGoalById(GOAL_B_ID);
    expect(auditFailResult).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    errSpy.mockRestore();
  });

  test("saveTargetGoal captures timezone once with fallback and keeps captured timezone immutable", async () => {
    const savedGoal = {
      id: GOAL_A_ID,
      student_id: STUDENT_A_ID,
      role_track: "swe_tech",
      target_tier: "product_startups",
      target_companies: "Stripe",
      target_date: "2028-01-10",
      status: "active",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };

    // Invalid input performs no RPC mutation.
    const invalid = await saveTargetGoal({
      targetTier: "product_startups",
      targetDate: "2020-01-01",
      timezone: "America/New_York",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("VALIDATION_ERROR");
      expect(invalid.error.fieldErrors?.targetDate).toBeDefined();
    }
    expect(mockRpc).not.toHaveBeenCalled();

    // First save with invalid browser timezone falls back to Asia/Kolkata.
    mockRpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({ data: savedGoal, error: null }),
    });
    const firstSave = await saveTargetGoal({
      targetTier: "product_startups",
      targetCompanies: "  Stripe  ",
      targetDate: "2028-01-10",
      timezone: "Not/A_Zone",
    });
    expect(firstSave).toEqual({ ok: true, data: savedGoal });
    expect(mockRpc).toHaveBeenCalledWith("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "product_startups",
      p_target_companies: "Stripe",
      p_target_date: "2028-01-10",
      p_timezone: "Asia/Kolkata",
    });

    // Subsequent save with timezone already captured keeps student.timezone immutable.
    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: {
        user: { id: STUDENT_A_ID, email: "aarav@college.edu" },
        student: makeStudent({
          timezone: "America/New_York",
          timezone_captured_at: "2026-12-16T00:00:00Z",
        }),
      },
    });
    mockRpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({ data: savedGoal, error: null }),
    });
    await saveTargetGoal({
      targetTier: "product_startups",
      targetCompanies: "Stripe",
      targetDate: "2028-01-10",
      timezone: "Europe/London",
    });
    expect(mockRpc).toHaveBeenLastCalledWith("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "product_startups",
      p_target_companies: "Stripe",
      p_target_date: "2028-01-10",
      p_timezone: "America/New_York",
    });
  });

  test("saveTargetGoal guards null/non-object input and maps 22023 and generic RPC errors", async () => {
    const nullResult = await saveTargetGoal(null as unknown as never);
    expect(nullResult.ok).toBe(false);
    if (!nullResult.ok) {
      expect(nullResult.error.code).toBe("VALIDATION_ERROR");
      expect(nullResult.error.fieldErrors?.targetTier).toBeDefined();
      expect(nullResult.error.fieldErrors?.targetDate).toBeDefined();
    }

    const arrayResult = await saveTargetGoal([] as unknown as never);
    expect(arrayResult.ok).toBe(false);
    if (!arrayResult.ok) {
      expect(arrayResult.error.code).toBe("VALIDATION_ERROR");
    }
    expect(mockRpc).not.toHaveBeenCalled();

    const rpcValidationCases: Array<{
      dbMessage: string;
      expectedField: string;
    }> = [
      { dbMessage: "Target date must be in the future", expectedField: "targetDate" },
      { dbMessage: "Target date is required", expectedField: "targetDate" },
      { dbMessage: "Invalid target tier", expectedField: "targetTier" },
      {
        dbMessage: "Target companies must be 200 characters or fewer",
        expectedField: "targetCompanies",
      },
      {
        dbMessage: "Only swe_tech role track is supported",
        expectedField: "roleTrack",
      },
    ];

    for (const testCase of rpcValidationCases) {
      mockRpc.mockReturnValueOnce({
        single: vi.fn().mockResolvedValueOnce({
          data: null,
          error: { code: "22023", message: testCase.dbMessage },
        }),
      });
      const res = await saveTargetGoal({
        targetTier: "faang_big_tech",
        targetDate: "2099-06-15",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("VALIDATION_ERROR");
        expect(res.error.fieldErrors?.[testCase.expectedField]).toBeDefined();
      }
    }

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({
        data: null,
        error: { code: "50000", message: "db outage" },
      }),
    });
    const genericErr = await saveTargetGoal({
      targetTier: "faang_big_tech",
      targetDate: "2099-06-15",
    });
    expect(genericErr).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    errSpy.mockRestore();
  });

  test("getTargetGoalById rejects non-UUID/empty IDs and maps expire/select errors to SERVICE_UNAVAILABLE", async () => {
    const nonUuid = await getTargetGoalById("not-a-uuid");
    expect(nonUuid).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockAuditInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "target_goal",
      resource_id: "not-a-uuid",
      metadata: {},
    });

    const emptyId = await getTargetGoalById("   ");
    expect(emptyId.ok).toBe(false);
    expect(mockAuditInsert).toHaveBeenLastCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "target_goal",
      resource_id: "(empty)",
      metadata: {},
    });

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "rpc err" } });
    const expireErr = await getTargetGoalById(GOAL_A_ID);
    expect(expireErr).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    mockRpc.mockResolvedValueOnce({ data: 0, error: null });
    mockTargetGoalSelectMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "select err" },
    });
    const selectErr = await getTargetGoalById(GOAL_A_ID);
    expect(selectErr).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    errSpy.mockRestore();
  });
});
