import { beforeEach, describe, expect, test, vi } from "vitest";
import { CANONICAL_TOPIC_MODULES } from "../../supabase/seed/canonical-content";

const {
  mockRequireStudent,
  mockListTopicModules,
  mockListMyPracticeAttempts,
  mockServerMaybeSingle,
  mockAdminState,
  mockAdminRpc,
  mockAuditInsert,
} = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockListTopicModules: vi.fn(),
  mockListMyPracticeAttempts: vi.fn(),
  mockServerMaybeSingle: vi.fn(),
  mockAdminState: {
    existingSnapshot: null as Record<string, unknown> | null,
    snapshotLookupError: null as { message: string } | null,
    existingScore: null as Record<string, unknown> | null,
    scoreLookupError: null as { message: string } | null,
  },
  mockAdminRpc: vi.fn(),
  mockAuditInsert: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/modules/onboarding", async () => {
  const actual = await vi.importActual<typeof import("@/modules/onboarding")>(
    "@/modules/onboarding"
  );
  return {
    ...actual,
    requireStudent: mockRequireStudent,
  };
});

vi.mock("@/modules/roadmap", () => ({
  listTopicModules: mockListTopicModules,
}));

vi.mock("@/modules/practice/attempts", () => ({
  listMyPracticeAttempts: mockListMyPracticeAttempts,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockServerMaybeSingle,
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: mockAdminRpc,
    from: (table: string) => {
      if (table === "audit_events") {
        return { insert: mockAuditInsert };
      }

      if (table === "readiness_snapshots") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: mockAdminState.existingSnapshot,
                  error: mockAdminState.snapshotLookupError,
                }),
              }),
            }),
          }),
        };
      }

      if (table === "readiness_scores") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: mockAdminState.existingScore,
                error: mockAdminState.scoreLookupError,
              }),
            }),
          }),
        };
      }

      throw new Error(`Unexpected admin table: ${table}`);
    },
  }),
}));

import {
  calculateReadinessScore,
  getReadinessScoreById,
  getReadinessSnapshotById,
  recomputeMyReadinessScore,
} from "@/modules/readiness";

const STUDENT_A_ID = "11111111-1111-1111-1111-111111111111";
const STUDENT_B_ID = "22222222-2222-2222-2222-222222222222";
const SCORE_B_ID = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const SNAP_B_ID = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const TOPIC_IDS = CANONICAL_TOPIC_MODULES.map((m) => m.id);

describe("AD-9 ReadinessScore calculation and persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditInsert.mockResolvedValue({ error: null });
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
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: CANONICAL_TOPIC_MODULES,
    });
    mockListMyPracticeAttempts.mockResolvedValue({
      ok: true,
      data: [],
    });
    mockAdminState.existingSnapshot = null;
    mockAdminState.snapshotLookupError = null;
    mockAdminState.existingScore = null;
    mockAdminState.scoreLookupError = null;
  });

  test("keeps ReadinessScore uncalibrated (score = null) when fewer than 5 scored attempts exist in published topics", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const fourRecentAttempts = [0, 1, 2, 3].map((idx) => ({
      topic_module_id: TOPIC_IDS[idx]!,
      difficulty: "medium" as const,
      is_correct: true,
      is_scored: true,
      is_self_reported: false,
      attempted_at: "2026-12-20T10:00:00Z",
    }));

    // Unscored, expired (>30d), and archived/unpublished topic attempts are excluded before counting 5 attempts.
    const result = calculateReadinessScore({
      attempts: [
        ...fourRecentAttempts,
        {
          topic_module_id: "archived-or-unknown-topic",
          difficulty: "hard",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-12-20T11:00:00Z",
        },
        {
          topic_module_id: TOPIC_IDS[4]!,
          difficulty: "hard",
          is_correct: true,
          is_scored: false,
          is_self_reported: false,
          attempted_at: "2026-12-20T10:00:00Z",
        },
        {
          topic_module_id: TOPIC_IDS[5]!,
          difficulty: "hard",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-11-10T10:00:00Z",
        },
      ],
      publishedTopicModuleIds: TOPIC_IDS,
      studentStatus: "active",
      now,
    });

    expect(TOPIC_IDS).toHaveLength(19);
    expect(result).toEqual({
      score: null,
      state: "uncalibrated",
      scoredAttemptsCount: 4,
      topicModulesCount: 19,
      topicBreakdown: {},
    });
  });

  test("computes difficulty-weighted accuracy averaged across all 19 published topics and ignores unpublished topic timestamps", () => {
    const now = new Date("2026-12-20T12:00:00Z");

    // 5 published attempts from 16 days ago -> stale (even though an unpublished topic attempt is today!)
    const result = calculateReadinessScore({
      attempts: [
        {
          topic_module_id: TOPIC_IDS[0]!,
          difficulty: "easy",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-12-04T10:00:00Z",
        },
        {
          topic_module_id: TOPIC_IDS[0]!,
          difficulty: "hard",
          is_correct: false,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-12-04T10:00:00Z",
        },
        {
          topic_module_id: TOPIC_IDS[1]!,
          difficulty: "medium",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-12-04T10:00:00Z",
        },
        {
          topic_module_id: TOPIC_IDS[1]!,
          difficulty: "hard",
          is_correct: true,
          is_scored: true,
          is_self_reported: true,
          attempted_at: "2026-12-04T10:00:00Z",
        },
        {
          topic_module_id: TOPIC_IDS[2]!,
          difficulty: "easy",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-12-04T10:00:00Z",
        },
        {
          topic_module_id: "archived-topic",
          difficulty: "hard",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          attempted_at: "2026-12-20T11:00:00Z",
        },
      ],
      publishedTopicModuleIds: TOPIC_IDS,
      studentStatus: "active",
      now,
    });

    // (0.25 + 1 + 1) / 19 * 100 = 11.84
    expect(result.state).toBe("stale");
    expect(result.scoredAttemptsCount).toBe(5);
    expect(result.topicModulesCount).toBe(19);
    expect(result.score).toBe(11.84);
    expect(result.topicBreakdown[TOPIC_IDS[0]!]?.score).toBe(0.25);
  });

  test("recomputeMyReadinessScore calls commit_readiness_update RPC and handles replay/scoreLookupError/RPC errors", async () => {
    const nowIso = new Date().toISOString();
    mockListMyPracticeAttempts.mockResolvedValueOnce({
      ok: true,
      data: [0, 1, 2, 3, 4].map((idx) => ({
        topic_module_id: TOPIC_IDS[idx]!,
        difficulty: "easy",
        is_correct: true,
        is_scored: true,
        is_self_reported: false,
        attempted_at: nowIso,
      })),
    });
    mockAdminRpc.mockResolvedValueOnce({
      data: {
        readiness_score: {
          id: "rs-1",
          student_id: STUDENT_A_ID,
          score: "26.32",
          state: "current",
          scored_attempts_count: 5,
          topic_modules_count: 19,
          topic_breakdown: {},
          computed_at: nowIso,
          created_at: nowIso,
          updated_at: nowIso,
        },
        snapshot: {
          id: "snap-1",
          readiness_score_id: "rs-1",
          student_id: STUDENT_A_ID,
          score: "26.32",
          state: "current",
          scored_attempts_count: 5,
          topic_modules_count: 19,
          source: "diagnostic",
          idempotency_key: "key-write-1",
          recorded_at: nowIso,
          created_at: nowIso,
        },
      },
      error: null,
    });

    const writeRes = await recomputeMyReadinessScore({
      source: "diagnostic",
      idempotencyKey: "key-write-1",
    });
    expect(writeRes.ok).toBe(true);
    if (writeRes.ok) {
      expect(writeRes.data.readinessScore.score).toBe(26.32);
      expect(writeRes.data.snapshot.id).toBe("snap-1");
    }
    expect(mockAdminRpc).toHaveBeenCalledWith(
      "commit_readiness_update",
      expect.objectContaining({
        p_student_id: STUDENT_A_ID,
        p_score: 26.32,
        p_state: "current",
        p_idempotency_key: "key-write-1",
      })
    );

    // Replay returns existing snapshot/score without RPC call.
    mockAdminState.existingSnapshot = {
      id: "snap-existing",
      readiness_score_id: "rs-1",
      student_id: STUDENT_A_ID,
      score: "47.37",
      state: "current",
      scored_attempts_count: 9,
      topic_modules_count: 19,
      source: "diagnostic",
      idempotency_key: "diag-key-1",
      recorded_at: "2026-12-20T00:00:00Z",
      created_at: "2026-12-20T00:00:00Z",
    };
    mockAdminState.existingScore = {
      id: "rs-1",
      student_id: STUDENT_A_ID,
      score: "47.37",
      state: "current",
      scored_attempts_count: 9,
      topic_modules_count: 19,
      topic_breakdown: {},
      computed_at: "2026-12-20T00:00:00Z",
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };

    const replay = await recomputeMyReadinessScore({
      source: "diagnostic",
      idempotencyKey: "diag-key-1",
    });
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.data.readinessScore.score).toBe(47.37);
      expect(replay.data.snapshot.id).toBe("snap-existing");
    }
    expect(mockAdminRpc).toHaveBeenCalledTimes(1);

    // scoreLookupError does NOT fall through — returns SERVICE_UNAVAILABLE.
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockAdminState.scoreLookupError = { message: "db error" };
    const lookupFailed = await recomputeMyReadinessScore({
      source: "diagnostic",
      idempotencyKey: "diag-key-1",
    });
    expect(lookupFailed.ok).toBe(false);
    if (!lookupFailed.ok) {
      expect(lookupFailed.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    expect(mockAdminRpc).toHaveBeenCalledTimes(1);

    // RPC error maps to SERVICE_UNAVAILABLE.
    mockAdminState.existingSnapshot = null;
    mockAdminState.scoreLookupError = null;
    mockAdminRpc.mockResolvedValueOnce({
      data: null,
      error: { message: "rpc down" },
    });
    const rpcErr = await recomputeMyReadinessScore({
      source: "recompute",
    });
    expect(rpcErr.ok).toBe(false);
    if (!rpcErr.ok) {
      expect(rpcErr.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    errSpy.mockRestore();
  });

  test("getReadinessScoreById and getReadinessSnapshotById enforce ownership, reject non-UUID/empty IDs, and log authz_denied", async () => {
    expect(await getReadinessScoreById("not-a-uuid")).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAuditInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "readiness_score",
      resource_id: "not-a-uuid",
      metadata: {},
    });

    expect(await getReadinessSnapshotById("")).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAuditInsert).toHaveBeenLastCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "readiness_snapshot",
      resource_id: "(empty)",
      metadata: {},
    });

    mockServerMaybeSingle.mockResolvedValueOnce({
      data: { id: SCORE_B_ID, student_id: STUDENT_B_ID },
      error: null,
    });
    const scoreCross = await getReadinessScoreById(SCORE_B_ID);
    expect(scoreCross).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    mockServerMaybeSingle.mockResolvedValueOnce({
      data: { id: SNAP_B_ID, student_id: STUDENT_B_ID },
      error: null,
    });
    const snapCross = await getReadinessSnapshotById(SNAP_B_ID);
    expect(snapCross).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
  });
});
