import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockRequireStudent, mockRpc, mockEntriesOrder } = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockRpc: vi.fn(),
  mockEntriesOrder: vi.fn(),
}));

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
          order: mockEntriesOrder,
        }),
      }),
    }),
  }),
}));

import {
  completeDiagnosticOnboarding,
  skipDiagnostic,
} from "@/modules/onboarding/skill-profile";

const STUDENT_A_ID = "11111111-1111-1111-1111-111111111111";

describe("SkillProfile skip and diagnostic activation helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: {
        user: { id: STUDENT_A_ID, email: "aarav@college.edu" },
        student: {
          id: STUDENT_A_ID,
          display_name: "Aarav",
          status: "onboarding",
          timezone: "Asia/Kolkata",
          timezone_captured_at: "2026-12-16T00:00:00Z",
          created_at: "2026-12-15T00:00:00Z",
          updated_at: "2026-12-16T00:00:00Z",
        },
      },
    });
  });

  test("skipDiagnostic validates beginner/intermediate/confident levels without calling RPC", async () => {
    const invalid = await skipDiagnostic({
      dsa: "expert",
      core_cs: "",
      aptitude: "confident",
    });

    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("VALIDATION_ERROR");
      expect(invalid.error.fieldErrors).toEqual({
        dsa: "Choose your comfort level.",
        core_cs: "Choose your comfort level.",
      });
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  test("skipDiagnostic maps 22023 RPC validation errors cleanly", async () => {
    const cases: Array<{
      rpcMessage: string;
      expectedCode: string;
      expectedField?: string;
    }> = [
      {
        rpcMessage: "Active target goal is required",
        expectedCode: "VALIDATION_ERROR",
      },
      {
        rpcMessage: "Diagnostic already completed",
        expectedCode: "DIAGNOSTIC_ALREADY_COMPLETED",
      },
      {
        rpcMessage: "Invalid dsa skill level",
        expectedCode: "VALIDATION_ERROR",
        expectedField: "dsa",
      },
      {
        rpcMessage: "Invalid core_cs skill level",
        expectedCode: "VALIDATION_ERROR",
        expectedField: "core_cs",
      },
      {
        rpcMessage: "Invalid aptitude skill level",
        expectedCode: "VALIDATION_ERROR",
        expectedField: "aptitude",
      },
    ];

    for (const testCase of cases) {
      mockRpc.mockReturnValueOnce({
        single: vi.fn().mockResolvedValueOnce({
          data: null,
          error: { code: "22023", message: testCase.rpcMessage },
        }),
      });

      const res = await skipDiagnostic({
        dsa: "beginner",
        core_cs: "intermediate",
        aptitude: "confident",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe(testCase.expectedCode);
        if (testCase.expectedField) {
          expect(res.error.fieldErrors?.[testCase.expectedField]).toBeDefined();
        }
      }
    }
  });

  test("skipDiagnostic saves category self-ratings and keeps ReadinessScore uncalibrated", async () => {
    mockRpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({
        data: {
          id: "rs-1",
          student_id: STUDENT_A_ID,
          score: null,
          state: "uncalibrated",
          scored_attempts_count: 0,
          topic_modules_count: 19,
          topic_breakdown: {},
          computed_at: "2026-12-20T00:00:00Z",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
        error: null,
      }),
    });
    mockEntriesOrder.mockResolvedValueOnce({
      data: [
        {
          id: "sp-1",
          student_id: STUDENT_A_ID,
          category: "aptitude",
          level: "confident",
          source: "diagnostic_skip",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
        {
          id: "sp-2",
          student_id: STUDENT_A_ID,
          category: "core_cs",
          level: "intermediate",
          source: "diagnostic_skip",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
        {
          id: "sp-3",
          student_id: STUDENT_A_ID,
          category: "dsa",
          level: "beginner",
          source: "diagnostic_skip",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
      ],
      error: null,
    });

    const res = await skipDiagnostic({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });

    expect(mockRpc).toHaveBeenCalledWith("skip_diagnostic_onboarding", {
      p_dsa_level: "beginner",
      p_core_cs_level: "intermediate",
      p_aptitude_level: "confident",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.readiness.state).toBe("uncalibrated");
      expect(res.data.readiness.score).toBeNull();
      expect(res.data.skillProfile).toHaveLength(3);
    }
  });

  test("completeDiagnosticOnboarding invokes complete_diagnostic_onboarding RPC", async () => {
    mockRpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({
        data: { id: STUDENT_A_ID, status: "active" },
        error: null,
      }),
    });

    const res = await completeDiagnosticOnboarding();
    expect(mockRpc).toHaveBeenCalledWith("complete_diagnostic_onboarding");
    expect(res.ok).toBe(true);
  });
});
