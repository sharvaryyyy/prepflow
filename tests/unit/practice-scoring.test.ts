import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PracticeItem } from "@/modules/practice/types";
import { CANONICAL_TOPIC_MODULES } from "../../supabase/seed/canonical-content";

const {
  mockRequireStudent,
  mockGetActiveTargetGoal,
  mockListTopicModules,
  mockListDiagnosticPracticeItems,
  mockServerMaybeSingle,
  mockServerPages,
  mockRangeCalls,
  mockAdminState,
  mockAdminRpc,
  mockAuditInsert,
} = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockGetActiveTargetGoal: vi.fn(),
  mockListTopicModules: vi.fn(),
  mockListDiagnosticPracticeItems: vi.fn(),
  mockServerMaybeSingle: vi.fn(),
  mockServerPages: [] as Array<Array<Record<string, unknown>>>,
  mockRangeCalls: [] as Array<[number, number]>,
  mockAdminState: {
    existingDiagnosticAttempts: [] as Array<Record<string, unknown>>,
    answerKeys: [] as Array<Record<string, unknown>>,
    insertedAttempts: [] as Array<Record<string, unknown>>,
    insertError: null as { code?: string; message: string } | null,
    lastInsertPayload: null as Array<Record<string, unknown>> | null,
    practiceItemsSnapshot: [] as Array<Record<string, unknown>>,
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
    getActiveTargetGoal: mockGetActiveTargetGoal,
  };
});

vi.mock("@/modules/roadmap", () => ({
  listTopicModules: mockListTopicModules,
}));

vi.mock("@/modules/practice/queries", () => ({
  listDiagnosticPracticeItems: mockListDiagnosticPracticeItems,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => {
      const chain = {
        select: () => chain,
        eq: (col: string, val: unknown) => {
          void col;
          void val;
          return chain;
        },
        gte: () => chain,
        order: () => chain,
        maybeSingle: mockServerMaybeSingle,
        range: (start: number, end: number) => {
          mockRangeCalls.push([start, end]);
          const pageIndex = Math.floor(start / 1000);
          const rows = mockServerPages[pageIndex] ?? [];
          return Promise.resolve({ data: rows, error: null });
        },
      };
      return chain;
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: mockAdminRpc,
    from: (table: string) => {
      if (table === "audit_events") {
        return { insert: mockAuditInsert };
      }

      if (table === "practice_item_answer_keys") {
        return {
          select: () => ({
            in: async () => ({
              data: mockAdminState.answerKeys,
              error: null,
            }),
          }),
        };
      }

      if (table === "practice_items") {
        return {
          select: () => ({
            in: async () => ({
              data: mockAdminState.practiceItemsSnapshot,
              error: null,
            }),
          }),
        };
      }

      if (table === "practice_attempts") {
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({
                data: mockAdminState.existingDiagnosticAttempts,
                error: null,
              }),
            }),
          }),
          insert: (rows: Array<Record<string, unknown>>) => {
            mockAdminState.lastInsertPayload = rows;
            return {
              select: async () => ({
                data: mockAdminState.insertError
                  ? null
                  : mockAdminState.insertedAttempts.length > 0
                    ? mockAdminState.insertedAttempts
                    : rows.map((row, idx) => ({
                        id: `att-${idx + 1}`,
                        created_at: "2026-12-20T00:00:00Z",
                        ...row,
                      })),
                error: mockAdminState.insertError,
              }),
            };
          },
        };
      }

      throw new Error(`Unexpected admin table: ${table}`);
    },
  }),
}));

import {
  getCompletedDiagnosticResults,
  getPracticeAttemptById,
  listMyPracticeAttempts,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  submitDiagnosticAttempts,
  submitDiagnosticWithReadiness,
} from "@/modules/practice";

const STUDENT_A_ID = "11111111-1111-1111-1111-111111111111";
const STUDENT_B_ID = "22222222-2222-2222-2222-222222222222";
const ATTEMPT_B_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

function makeDiagnosticItems(): PracticeItem[] {
  return [
    {
      id: "diag-1",
      topic_module_id: "dsa-arrays-hashing",
      title: "Item 1",
      prompt: "Prompt 1",
      format: "mcq",
      difficulty: "easy",
      is_diagnostic: true,
      diagnostic_order: 1,
      estimated_seconds: 45,
      options: [
        { id: "a", text: "Wrong 1" },
        { id: "b", text: "Right 1" },
      ],
      status: "published",
      archived_at: null,
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-15T00:00:00Z",
    },
    {
      id: "diag-2",
      topic_module_id: "core-cs-os",
      title: "Item 2",
      prompt: "Prompt 2",
      format: "mcq",
      difficulty: "medium",
      is_diagnostic: true,
      diagnostic_order: 2,
      estimated_seconds: 60,
      options: [
        { id: "a", text: "Right 2" },
        { id: "b", text: "Wrong 2" },
      ],
      status: "published",
      archived_at: null,
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-15T00:00:00Z",
    },
  ];
}

describe("practice scoring and ownership checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockServerPages.length = 0;
    mockRangeCalls.length = 0;
    mockAuditInsert.mockResolvedValue({ error: null });
    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: {
        user: { id: STUDENT_A_ID, email: "aarav@college.edu" },
        student: {
          id: STUDENT_A_ID,
          display_name: "Aarav",
          status: "onboarding",
          timezone: "America/New_York",
          timezone_captured_at: "2026-12-16T00:00:00Z",
          created_at: "2026-12-15T00:00:00Z",
          updated_at: "2026-12-16T00:00:00Z",
        },
      },
    });
    mockGetActiveTargetGoal.mockResolvedValue({
      ok: true,
      data: { id: "goal-1", status: "active" },
    });
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: CANONICAL_TOPIC_MODULES,
    });
    mockListDiagnosticPracticeItems.mockResolvedValue({
      ok: true,
      data: makeDiagnosticItems(),
    });
    mockAdminState.existingDiagnosticAttempts = [];
    mockAdminState.answerKeys = [
      {
        practice_item_id: "diag-1",
        correct_option_id: "b",
        explanation: "Explanation 1",
      },
      {
        practice_item_id: "diag-2",
        correct_option_id: "a",
        explanation: "Explanation 2",
      },
    ];
    mockAdminState.insertedAttempts = [];
    mockAdminState.insertError = null;
    mockAdminState.lastInsertPayload = null;
    mockAdminState.practiceItemsSnapshot = makeDiagnosticItems();
  });

  test("enforces MAX_IDEMPOTENCY_KEY_LENGTH = 64 and active TargetGoal in submitDiagnosticWithReadiness", async () => {
    expect(MAX_IDEMPOTENCY_KEY_LENGTH).toBe(64);

    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    const noGoal = await submitDiagnosticWithReadiness({
      answers: [
        { practiceItemId: "diag-1", selectedOptionId: "b" },
        { practiceItemId: "diag-2", selectedOptionId: "a" },
      ],
      idempotencyKey: "key-1",
    });
    expect(noGoal).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before starting the diagnostic.",
      },
    });
    expect(mockAdminRpc).not.toHaveBeenCalled();

    const longKey = await submitDiagnosticWithReadiness({
      answers: [
        { practiceItemId: "diag-1", selectedOptionId: "b" },
        { practiceItemId: "diag-2", selectedOptionId: "a" },
      ],
      idempotencyKey: "k".repeat(65),
    });
    expect(longKey.ok).toBe(false);
    if (!longKey.ok) {
      expect(longKey.error.code).toBe("VALIDATION_ERROR");
    }
  });

  test("submitDiagnosticWithReadiness commits atomically via commit_diagnostic_submission RPC and handles 22023 errors", async () => {
    mockServerPages.push([]);
    mockAdminRpc.mockResolvedValueOnce({
      data: {
        already_committed: false,
        attempts: [
          {
            id: "att-1",
            student_id: STUDENT_A_ID,
            practice_item_id: "diag-1",
            topic_module_id: "dsa-arrays-hashing",
            source: "diagnostic",
            format: "mcq",
            difficulty: "easy",
            selected_option_id: "b",
            is_correct: true,
            is_scored: true,
            is_self_reported: false,
            timezone: "America/New_York",
            idempotency_key: "batch-1:diag-1",
            batch_idempotency_key: "batch-1",
            attempted_at: "2026-12-20T00:00:00Z",
            created_at: "2026-12-20T00:00:00Z",
          },
          {
            id: "att-2",
            student_id: STUDENT_A_ID,
            practice_item_id: "diag-2",
            topic_module_id: "core-cs-os",
            source: "diagnostic",
            format: "mcq",
            difficulty: "medium",
            selected_option_id: "b",
            is_correct: false,
            is_scored: true,
            is_self_reported: false,
            timezone: "America/New_York",
            idempotency_key: "batch-1:diag-2",
            batch_idempotency_key: "batch-1",
            attempted_at: "2026-12-20T00:00:00Z",
            created_at: "2026-12-20T00:00:00Z",
          },
        ],
        readiness_score: {
          id: "rs-1",
          student_id: STUDENT_A_ID,
          score: null,
          state: "uncalibrated",
          scored_attempts_count: 2,
          topic_modules_count: 19,
          topic_breakdown: {},
          computed_at: "2026-12-20T00:00:00Z",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
      },
      error: null,
    });

    const res = await submitDiagnosticWithReadiness({
      answers: [
        { practiceItemId: "diag-1", selectedOptionId: "b" },
        { practiceItemId: "diag-2", selectedOptionId: "b" },
      ],
      idempotencyKey: "batch-1",
    });

    expect(mockAdminRpc).toHaveBeenCalledWith(
      "commit_diagnostic_submission",
      expect.objectContaining({
        p_student_id: STUDENT_A_ID,
        p_idempotency_key: "batch-1",
      })
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.totalCount).toBe(2);
      expect(res.data.correctCount).toBe(1);
      expect(res.data.readiness.state).toBe("uncalibrated");
    }

    // RPC 22023 'Diagnostic already completed' maps cleanly.
    mockServerPages.push([]);
    mockAdminRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "Diagnostic already completed" },
    });
    const completed = await submitDiagnosticWithReadiness({
      answers: [
        { practiceItemId: "diag-1", selectedOptionId: "b" },
        { practiceItemId: "diag-2", selectedOptionId: "a" },
      ],
      idempotencyKey: "batch-2",
    });
    expect(completed.ok).toBe(false);
    if (!completed.ok) {
      expect(completed.error.code).toBe("DIAGNOSTIC_ALREADY_COMPLETED");
    }
  });

  test("grades server-side against answer keys and stamps student timezone onto each PracticeAttempt", async () => {
    const res = await submitDiagnosticAttempts({
      answers: [
        { practiceItemId: "diag-1", selectedOptionId: "b" },
        { practiceItemId: "diag-2", selectedOptionId: "b" },
      ],
      idempotencyKey: "batch-key-1",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.alreadyCommitted).toBe(false);
      expect(res.data.totalCount).toBe(2);
      expect(res.data.correctCount).toBe(1);
      expect(res.data.feedback).toEqual([
        expect.objectContaining({
          practiceItemId: "diag-1",
          selectedOptionId: "b",
          correctOptionId: "b",
          isCorrect: true,
          explanation: "Explanation 1",
        }),
        expect.objectContaining({
          practiceItemId: "diag-2",
          selectedOptionId: "b",
          correctOptionId: "a",
          isCorrect: false,
          explanation: "Explanation 2",
        }),
      ]);
    }

    expect(mockAdminState.lastInsertPayload).toEqual([
      expect.objectContaining({
        student_id: STUDENT_A_ID,
        practice_item_id: "diag-1",
        timezone: "America/New_York",
        idempotency_key: "batch-key-1:diag-1",
        batch_idempotency_key: "batch-key-1",
      }),
      expect.objectContaining({
        student_id: STUDENT_A_ID,
        practice_item_id: "diag-2",
        timezone: "America/New_York",
        idempotency_key: "batch-key-1:diag-2",
        batch_idempotency_key: "batch-key-1",
      }),
    ]);
  });

  test("rejects incomplete answers or invalid option IDs with VALIDATION_ERROR without inserting", async () => {
    const missing = await submitDiagnosticAttempts({
      answers: [{ practiceItemId: "diag-1", selectedOptionId: "b" }],
      idempotencyKey: "batch-key-1",
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("VALIDATION_ERROR");
      expect(missing.error.fieldErrors?.["diag-2"]).toBeDefined();
    }
    expect(mockAdminState.lastInsertPayload).toBeNull();
  });

  test("getCompletedDiagnosticResults joins practice_items + answer_keys, resolves option texts, and sorts by diagnostic_order", async () => {
    mockAdminState.existingDiagnosticAttempts = [];
    expect(await getCompletedDiagnosticResults()).toEqual({
      ok: true,
      data: null,
    });

    // Return attempts in reverse diagnostic_order to verify sorting.
    mockAdminState.existingDiagnosticAttempts = [
      {
        id: "att-2",
        student_id: STUDENT_A_ID,
        practice_item_id: "diag-2",
        topic_module_id: "core-cs-os",
        source: "diagnostic",
        format: "mcq",
        difficulty: "medium",
        selected_option_id: "b",
        is_correct: false,
        is_scored: true,
        is_self_reported: false,
        timezone: "America/New_York",
        idempotency_key: "k:diag-2",
        batch_idempotency_key: "k",
        attempted_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
      },
      {
        id: "att-1",
        student_id: STUDENT_A_ID,
        practice_item_id: "diag-1",
        topic_module_id: "dsa-arrays-hashing",
        source: "diagnostic",
        format: "mcq",
        difficulty: "easy",
        selected_option_id: "b",
        is_correct: true,
        is_scored: true,
        is_self_reported: false,
        timezone: "America/New_York",
        idempotency_key: "k:diag-1",
        batch_idempotency_key: "k",
        attempted_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
      },
    ];

    const populated = await getCompletedDiagnosticResults();
    expect(populated.ok).toBe(true);
    if (populated.ok && populated.data) {
      expect(populated.data.totalCount).toBe(2);
      expect(populated.data.correctCount).toBe(1);
      expect(populated.data.feedback).toEqual([
        {
          practiceItemId: "diag-1",
          topicModuleId: "dsa-arrays-hashing",
          title: "Item 1",
          difficulty: "easy",
          diagnosticOrder: 1,
          selectedOptionId: "b",
          selectedOptionText: "Right 1",
          correctOptionId: "b",
          correctOptionText: "Right 1",
          isCorrect: true,
          explanation: "Explanation 1",
        },
        {
          practiceItemId: "diag-2",
          topicModuleId: "core-cs-os",
          title: "Item 2",
          difficulty: "medium",
          diagnosticOrder: 2,
          selectedOptionId: "b",
          selectedOptionText: "Wrong 2",
          correctOptionId: "a",
          correctOptionText: "Right 2",
          isCorrect: false,
          explanation: "Explanation 2",
        },
      ]);
    }
  });

  test("listMyPracticeAttempts paginates across > 1000 rows", async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({ id: `p1-${i}` }));
    const page2 = Array.from({ length: 25 }, (_, i) => ({ id: `p2-${i}` }));
    mockServerPages.push(page1, page2);

    const res = await listMyPracticeAttempts({ isScored: true });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toHaveLength(1025);
    }
    expect(mockRangeCalls).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  test("getPracticeAttemptById enforces ownership and rejects non-UUID/empty IDs with authz_denied", async () => {
    const nonUuid = await getPracticeAttemptById("not-a-uuid");
    expect(nonUuid).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAuditInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "practice_attempt",
      resource_id: "not-a-uuid",
      metadata: {},
    });

    const empty = await getPracticeAttemptById("   ");
    expect(empty.ok).toBe(false);
    expect(mockAuditInsert).toHaveBeenLastCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "practice_attempt",
      resource_id: "(empty)",
      metadata: {},
    });

    mockServerMaybeSingle.mockResolvedValueOnce({
      data: { id: ATTEMPT_B_ID, student_id: STUDENT_B_ID },
      error: null,
    });
    const cross = await getPracticeAttemptById(ATTEMPT_B_ID);
    expect(cross).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAuditInsert).toHaveBeenLastCalledWith({
      event_type: "authz_denied",
      actor_student_id: STUDENT_A_ID,
      resource_type: "practice_attempt",
      resource_id: ATTEMPT_B_ID,
      metadata: {},
    });
  });
});
