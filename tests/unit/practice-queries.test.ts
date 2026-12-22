import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PracticeItem } from "@/modules/practice";
import type { TopicModule } from "@/modules/roadmap";

const {
  mockRequireStudent,
  mockListTopicModules,
  mockListMyPracticeAttempts,
  mockFrom,
  mockSelect,
  mockQueryState,
} = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockListTopicModules: vi.fn(),
  mockListMyPracticeAttempts: vi.fn(),
  mockFrom: vi.fn(),
  mockSelect: vi.fn(),
  mockQueryState: {
    rows: [] as Array<Record<string, unknown>>,
    error: null as { message: string } | null,
    eqCalls: [] as Array<[string, unknown]>,
    isCalls: [] as Array<[string, unknown]>,
    orderCalls: [] as Array<[string, { ascending: boolean }]>,
    rangeCalls: [] as Array<[number, number]>,
  },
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

vi.mock("@/modules/roadmap", async () => {
  const actual = await vi.importActual<typeof import("@/modules/roadmap")>(
    "@/modules/roadmap"
  );
  return {
    ...actual,
    listTopicModules: mockListTopicModules,
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      mockFrom(table);
      const localEqCalls: Array<[string, unknown]> = [];
      const chain = {
        select: (cols: string) => {
          mockSelect(cols);
          return chain;
        },
        eq: (col: string, val: unknown) => {
          localEqCalls.push([col, val]);
          mockQueryState.eqCalls.push([col, val]);
          return chain;
        },
        is: (col: string, val: unknown) => {
          mockQueryState.isCalls.push([col, val]);
          return chain;
        },
        order: (col: string, opts: { ascending: boolean }) => {
          mockQueryState.orderCalls.push([col, opts]);
          const isDiagQuery = localEqCalls.some(
            ([c, v]) => c === "is_diagnostic" && v === true
          );
          if (isDiagQuery && mockQueryState.orderCalls.length >= 2) {
            return Promise.resolve({
              data: mockQueryState.error ? null : mockQueryState.rows,
              error: mockQueryState.error,
            });
          }
          return chain;
        },
        range: (from: number, to: number) => {
          mockQueryState.rangeCalls.push([from, to]);
          return Promise.resolve({
            data: mockQueryState.error
              ? null
              : mockQueryState.rows.slice(from, to + 1),
            error: mockQueryState.error,
          });
        },
        maybeSingle: () => {
          const idEq = localEqCalls.find(([c]) => c === "id");
          const matched = idEq
            ? mockQueryState.rows.find((row) => row.id === idEq[1]) ?? null
            : mockQueryState.rows[0] ?? null;
          return Promise.resolve({
            data: mockQueryState.error ? null : matched,
            error: mockQueryState.error,
          });
        },
      };
      return chain;
    },
  }),
}));

vi.mock("@/modules/practice/attempts", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/practice/attempts")
  >("@/modules/practice/attempts");
  return {
    ...actual,
    listMyPracticeAttempts: mockListMyPracticeAttempts,
  };
});

import {
  getPracticeItemById,
  listDiagnosticPracticeItems,
  listPracticeCatalog,
} from "@/modules/practice";

const AUTH_STUDENT = {
  ok: true as const,
  data: {
    user: { id: "11111111-1111-1111-1111-111111111111" },
    student: {
      id: "11111111-1111-1111-1111-111111111111",
      display_name: "Aarav",
      status: "onboarding" as const,
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-15T00:00:00Z",
    },
  },
};

const PUBLISHED_MODULES: TopicModule[] = [
  {
    id: "dsa-arrays-hashing",
    category: "dsa",
    title: "Arrays & Hashing",
    description: "",
    sort_order: 20,
    estimated_minutes: 90,
    status: "published",
    archived_at: null,
    source: "PrepFlow Original",
    license: "CC-BY-4.0",
    created_at: "2026-12-15T00:00:00Z",
    updated_at: "2026-12-15T00:00:00Z",
  },
  {
    id: "core-cs-os",
    category: "core_cs",
    title: "Operating Systems",
    description: "",
    sort_order: 200,
    estimated_minutes: 60,
    status: "published",
    archived_at: null,
    source: "PrepFlow Original",
    license: "CC-BY-4.0",
    created_at: "2026-12-15T00:00:00Z",
    updated_at: "2026-12-15T00:00:00Z",
  },
];

function makeItemRow(
  overrides: Omit<Partial<PracticeItem>, "options"> & {
    options?: unknown;
  } & Record<string, unknown>
): Record<string, unknown> {
  return {
    id: "diag-dsa-arrays-prefix-sum",
    topic_module_id: "dsa-arrays-hashing",
    title: "Range Sum Queries",
    prompt: "Which approach answers range sums in O(1)?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: true,
    diagnostic_order: 1,
    estimated_seconds: 45,
    options: [
      { id: "a", text: "Sort first" },
      { id: "b", text: "Prefix sum" },
    ],
    status: "published",
    archived_at: null,
    source: "PrepFlow Original",
    license: "CC-BY-4.0",
    created_at: "2026-12-15T00:00:00Z",
    updated_at: "2026-12-15T00:00:00Z",
    ...overrides,
  };
}

describe("listDiagnosticPracticeItems", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryState.rows = [];
    mockQueryState.error = null;
    mockQueryState.eqCalls = [];
    mockQueryState.isCalls = [];
    mockQueryState.orderCalls = [];
    mockQueryState.rangeCalls = [];
    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: PUBLISHED_MODULES,
    });
    mockListMyPracticeAttempts.mockResolvedValue({
      ok: true,
      data: [],
    });
  });

  test("propagates UNAUTHORIZED without querying practice_items", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    const result = await listDiagnosticPracticeItems();
    expect(result).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test("hides archived items and items belonging to archived topics, and sorts by diagnostic_order", async () => {
    mockQueryState.rows = [
      makeItemRow({
        id: "diag-core-cs-os",
        topic_module_id: "core-cs-os",
        diagnostic_order: 2,
      }),
      makeItemRow({
        id: "diag-archived-item",
        topic_module_id: "dsa-arrays-hashing",
        diagnostic_order: 3,
        status: "archived",
        archived_at: "2026-12-15T02:00:00Z",
      }),
      makeItemRow({
        id: "diag-archived-topic-item",
        topic_module_id: "archived-topic",
        diagnostic_order: 4,
      }),
      makeItemRow({
        id: "diag-non-diagnostic",
        topic_module_id: "dsa-arrays-hashing",
        is_diagnostic: false,
        diagnostic_order: 5,
      }),
      makeItemRow({
        id: "diag-dsa-arrays-prefix-sum",
        topic_module_id: "dsa-arrays-hashing",
        diagnostic_order: 1,
      }),
    ];

    const result = await listDiagnosticPracticeItems();

    expect(mockFrom).toHaveBeenCalledWith("practice_items");
    expect(mockFrom).not.toHaveBeenCalledWith("practice_item_answer_keys");
    expect(mockQueryState.eqCalls).toContainEqual(["is_diagnostic", true]);
    expect(mockQueryState.eqCalls).toContainEqual(["status", "published"]);
    expect(mockQueryState.isCalls).toContainEqual(["archived_at", null]);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.map((i) => i.id)).toEqual([
        "diag-dsa-arrays-prefix-sum",
        "diag-core-cs-os",
      ]);
    }
  });

  test("omits any answer key, solution, or explanation fields from SELECT and returned records", async () => {
    mockQueryState.rows = [
      makeItemRow({
        id: "diag-dsa-arrays-prefix-sum",
        correct_option_id: "b",
        reference_solution: "secret solution",
        explanation: "secret explanation",
        answer_key: { correct: "b" },
        options: [
          { id: "a", text: "Sort first", is_correct: false },
          { id: "b", text: "Prefix sum", is_correct: true },
        ],
      }),
    ];

    const result = await listDiagnosticPracticeItems();

    const selectedCols = mockSelect.mock.calls[0]?.[0] as string;
    expect(selectedCols).not.toContain("*");
    expect(selectedCols).not.toContain("correct_option_id");
    expect(selectedCols).not.toContain("reference_solution");
    expect(selectedCols).not.toContain("explanation");

    expect(result.ok).toBe(true);
    if (result.ok) {
      const item = result.data[0] as Record<string, unknown>;
      expect(item).not.toHaveProperty("correct_option_id");
      expect(item).not.toHaveProperty("reference_solution");
      expect(item).not.toHaveProperty("explanation");
      expect(item).not.toHaveProperty("answer_key");
      expect(item.options).toEqual([
        { id: "a", text: "Sort first" },
        { id: "b", text: "Prefix sum" },
      ]);
    }
  });

  test("propagates error from listTopicModules() without querying practice_items", async () => {
    mockListTopicModules.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    const result = await listDiagnosticPracticeItems();
    expect(result).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test("returns SERVICE_UNAVAILABLE when the database query fails", async () => {
    mockQueryState.error = { message: "db error" };

    const result = await listDiagnosticPracticeItems();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("SERVICE_UNAVAILABLE");
    }
  });
});

describe("listPracticeCatalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryState.rows = [];
    mockQueryState.error = null;
    mockQueryState.eqCalls = [];
    mockQueryState.isCalls = [];
    mockQueryState.orderCalls = [];
    mockQueryState.rangeCalls = [];
    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: PUBLISHED_MODULES,
    });
    mockListMyPracticeAttempts.mockResolvedValue({
      ok: true,
      data: [],
    });
  });

  test("propagates UNAUTHORIZED without querying DB", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    const result = await listPracticeCatalog();
    expect(result).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test("excludes diagnostic/archived items, omits answer keys, sorts canonically, and derives student-isolated solveStatus", async () => {
    mockQueryState.rows = [
      makeItemRow({
        id: "prac-os-mutex",
        topic_module_id: "core-cs-os",
        title: "Mutex vs Semaphore",
        format: "concept",
        difficulty: "easy",
        is_diagnostic: false,
        diagnostic_order: null,
        options: null,
        reference_solution: "secret",
        explanation: "secret",
      }),
      makeItemRow({
        id: "prac-arrays-hard",
        topic_module_id: "dsa-arrays-hashing",
        title: "Longest Consecutive Streak",
        format: "coding",
        difficulty: "hard",
        is_diagnostic: false,
        diagnostic_order: null,
        options: null,
      }),
      makeItemRow({
        id: "prac-arrays-med",
        topic_module_id: "dsa-arrays-hashing",
        title: "Subarray Sum K",
        format: "coding",
        difficulty: "medium",
        is_diagnostic: false,
        diagnostic_order: null,
        options: null,
      }),
      makeItemRow({
        id: "diag-should-exclude",
        topic_module_id: "dsa-arrays-hashing",
        is_diagnostic: true,
        diagnostic_order: 1,
      }),
      makeItemRow({
        id: "archived-should-exclude",
        topic_module_id: "dsa-arrays-hashing",
        is_diagnostic: false,
        diagnostic_order: null,
        status: "archived",
        archived_at: "2026-12-20T00:00:00Z",
      }),
      makeItemRow({
        id: "archived-topic-should-exclude",
        topic_module_id: "archived-topic",
        is_diagnostic: false,
        diagnostic_order: null,
      }),
    ];

    mockListMyPracticeAttempts.mockResolvedValueOnce({
      ok: true,
      data: [
        {
          id: "a1",
          student_id: AUTH_STUDENT.data.student.id,
          practice_item_id: "prac-arrays-med",
          topic_module_id: "dsa-arrays-hashing",
          source: "practice",
          format: "coding",
          difficulty: "medium",
          selected_option_id: null,
          is_correct: false,
          is_scored: true,
          is_self_reported: true,
          timezone: "UTC",
          idempotency_key: "k1",
          batch_idempotency_key: null,
          attempted_at: "2026-12-20T00:00:00Z",
          created_at: "2026-12-20T00:00:00Z",
        },
        {
          id: "a2",
          student_id: AUTH_STUDENT.data.student.id,
          practice_item_id: "prac-arrays-med",
          topic_module_id: "dsa-arrays-hashing",
          source: "practice",
          format: "coding",
          difficulty: "medium",
          selected_option_id: null,
          is_correct: true,
          is_scored: true,
          is_self_reported: true,
          timezone: "UTC",
          idempotency_key: "k2",
          batch_idempotency_key: null,
          attempted_at: "2026-12-21T00:00:00Z",
          created_at: "2026-12-21T00:00:00Z",
        },
        {
          id: "a3",
          student_id: AUTH_STUDENT.data.student.id,
          practice_item_id: "prac-os-mutex",
          topic_module_id: "core-cs-os",
          source: "practice",
          format: "concept",
          difficulty: "easy",
          selected_option_id: null,
          is_correct: false,
          is_scored: true,
          is_self_reported: false,
          timezone: "UTC",
          idempotency_key: "k3",
          batch_idempotency_key: null,
          attempted_at: "2026-12-21T00:00:00Z",
          created_at: "2026-12-21T00:00:00Z",
        },
        {
          id: "other-student-attempt",
          student_id: "22222222-2222-2222-2222-222222222222",
          practice_item_id: "prac-arrays-hard",
          topic_module_id: "dsa-arrays-hashing",
          source: "practice",
          format: "coding",
          difficulty: "hard",
          selected_option_id: null,
          is_correct: true,
          is_scored: true,
          is_self_reported: true,
          timezone: "UTC",
          idempotency_key: "k4",
          batch_idempotency_key: null,
          attempted_at: "2026-12-21T00:00:00Z",
          created_at: "2026-12-21T00:00:00Z",
        },
      ],
    });

    const result = await listPracticeCatalog();

    expect(mockFrom).toHaveBeenCalledWith("practice_items");
    expect(mockFrom).not.toHaveBeenCalledWith("practice_item_answer_keys");
    expect(mockQueryState.eqCalls).toContainEqual(["is_diagnostic", false]);

    const selectedCols = mockSelect.mock.calls[0]?.[0] as string;
    expect(selectedCols).not.toContain("reference_solution");
    expect(selectedCols).not.toContain("correct_option_id");
    expect(selectedCols).not.toContain("explanation");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.totalPublishedCount).toBe(3);
      expect(result.data.entries.map((e) => e.item.id)).toEqual([
        "prac-arrays-med",
        "prac-arrays-hard",
        "prac-os-mutex",
      ]);
      expect(result.data.entries.map((e) => e.solveStatus)).toEqual([
        "solved",
        "unsolved",
        "attempted",
      ]);
      expect(result.data.entries.map((e) => e.attemptsCount)).toEqual([2, 0, 1]);
      expect(result.data.entries[2]!.item).not.toHaveProperty(
        "reference_solution"
      );
    }
  });

  test("filters by topic, difficulty, solveStatus, category, and ignores unknown filter strings", async () => {
    mockQueryState.rows = [
      makeItemRow({
        id: "prac-arrays-med",
        topic_module_id: "dsa-arrays-hashing",
        title: "Subarray Sum K",
        format: "coding",
        difficulty: "medium",
        is_diagnostic: false,
        diagnostic_order: null,
        options: null,
      }),
      makeItemRow({
        id: "prac-os-easy",
        topic_module_id: "core-cs-os",
        title: "Mutex vs Semaphore",
        format: "concept",
        difficulty: "easy",
        is_diagnostic: false,
        diagnostic_order: null,
        options: null,
      }),
    ];

    mockListMyPracticeAttempts.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "a1",
          student_id: AUTH_STUDENT.data.student.id,
          practice_item_id: "prac-arrays-med",
          topic_module_id: "dsa-arrays-hashing",
          source: "practice",
          format: "coding",
          difficulty: "medium",
          selected_option_id: null,
          is_correct: true,
          is_scored: true,
          is_self_reported: true,
          timezone: "UTC",
          idempotency_key: "k1",
          batch_idempotency_key: null,
          attempted_at: "2026-12-20T00:00:00Z",
          created_at: "2026-12-20T00:00:00Z",
        },
      ],
    });

    const filtered = await listPracticeCatalog({
      topicModuleId: "dsa-arrays-hashing",
      difficulty: "medium",
      solveStatus: "solved",
    });
    expect(filtered.ok).toBe(true);
    if (filtered.ok) {
      expect(filtered.data.entries.map((e) => e.item.id)).toEqual([
        "prac-arrays-med",
      ]);
      expect(filtered.data.totalPublishedCount).toBe(2);
      expect(filtered.data.appliedFilters).toEqual({
        topicModuleId: "dsa-arrays-hashing",
        difficulty: "medium",
        solveStatus: "solved",
      });
    }

    const categoryFiltered = await listPracticeCatalog({ category: "dsa" });
    expect(categoryFiltered.ok).toBe(true);
    if (categoryFiltered.ok) {
      expect(categoryFiltered.data.entries.map((e) => e.item.id)).toEqual([
        "prac-arrays-med",
      ]);
      expect(categoryFiltered.data.appliedFilters).toEqual({
        category: "dsa",
      });
    }

    const conflictingCategoryAndTopic = await listPracticeCatalog({
      category: "core_cs",
      topicModuleId: "dsa-arrays-hashing",
    });
    expect(conflictingCategoryAndTopic.ok).toBe(true);
    if (conflictingCategoryAndTopic.ok) {
      expect(conflictingCategoryAndTopic.data.entries.map((e) => e.item.id)).toEqual([
        "prac-arrays-med",
      ]);
      expect(conflictingCategoryAndTopic.data.appliedFilters).toEqual({
        topicModuleId: "dsa-arrays-hashing",
      });
    }

    const unknownFilters = await listPracticeCatalog({
      topicModuleId: "nonexistent-topic",
      difficulty: "impossible",
      solveStatus: "bogus",
      category: "invalid-cat",
    });
    expect(unknownFilters.ok).toBe(true);
    if (unknownFilters.ok) {
      expect(unknownFilters.data.entries).toHaveLength(2);
      expect(unknownFilters.data.appliedFilters).toEqual({});
    }
  });

  test("treats unscored attempts with is_correct true as attempted rather than solved", async () => {
    mockQueryState.rows = [
      makeItemRow({
        id: "prac-arrays-med",
        topic_module_id: "dsa-arrays-hashing",
        title: "Subarray Sum K",
        is_diagnostic: false,
        diagnostic_order: null,
      }),
    ];
    mockListMyPracticeAttempts.mockResolvedValueOnce({
      ok: true,
      data: [
        {
          id: "a-unscored",
          student_id: AUTH_STUDENT.data.student.id,
          practice_item_id: "prac-arrays-med",
          topic_module_id: "dsa-arrays-hashing",
          source: "practice",
          format: "coding",
          difficulty: "medium",
          selected_option_id: null,
          is_correct: true,
          is_scored: false,
          is_self_reported: true,
          timezone: "UTC",
          idempotency_key: "k-unscored",
          batch_idempotency_key: null,
          attempted_at: "2026-12-20T00:00:00Z",
          created_at: "2026-12-20T00:00:00Z",
        },
      ],
    });

    const res = await listPracticeCatalog();
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.entries[0]?.solveStatus).toBe("attempted");
      expect(res.data.entries[0]?.attemptsCount).toBe(1);
    }
  });

  test("propagates errors from listTopicModules and listMyPracticeAttempts without querying items", async () => {
    mockListTopicModules.mockResolvedValueOnce({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "topics failed" },
    });
    const modulesFailed = await listPracticeCatalog();
    expect(modulesFailed).toEqual({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "topics failed" },
    });
    expect(mockFrom).not.toHaveBeenCalled();

    mockListMyPracticeAttempts.mockResolvedValueOnce({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "attempts failed" },
    });
    const attemptsFailed = await listPracticeCatalog();
    expect(attemptsFailed).toEqual({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "attempts failed" },
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test("paginates beyond 1000 rows and propagates failures cleanly", async () => {
    mockQueryState.rows = Array.from({ length: 1005 }, (_, i) =>
      makeItemRow({
        id: `prac-item-${String(i).padStart(4, "0")}`,
        topic_module_id: "dsa-arrays-hashing",
        title: `Problem ${String(i).padStart(4, "0")}`,
        is_diagnostic: false,
        diagnostic_order: null,
      })
    );

    const paged = await listPracticeCatalog();
    expect(paged.ok).toBe(true);
    if (paged.ok) {
      expect(paged.data.entries).toHaveLength(1005);
      expect(mockQueryState.rangeCalls).toEqual([
        [0, 999],
        [1000, 1999],
      ]);
    }

    mockQueryState.error = { message: "db error" };
    const failed = await listPracticeCatalog();
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.error.code).toBe("SERVICE_UNAVAILABLE");
    }
  });
});

describe("getPracticeItemById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryState.rows = [];
    mockQueryState.error = null;
    mockQueryState.eqCalls = [];
    mockQueryState.isCalls = [];
    mockQueryState.orderCalls = [];
    mockQueryState.rangeCalls = [];
    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: PUBLISHED_MODULES,
    });
  });

  test("validates auth and slug format, rejects missing/archived items with NOT_FOUND, and returns safe item", async () => {
    const invalidSlug = await getPracticeItemById("Invalid Slug!");
    expect(invalidSlug).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Practice problem not found." },
    });
    expect(mockFrom).not.toHaveBeenCalled();

    mockQueryState.rows = [
      makeItemRow({
        id: "prac-arrays-med",
        topic_module_id: "dsa-arrays-hashing",
        is_diagnostic: false,
        diagnostic_order: null,
        reference_solution: "secret",
      }),
      makeItemRow({
        id: "prac-archived-topic",
        topic_module_id: "archived-topic",
        is_diagnostic: false,
        diagnostic_order: null,
      }),
    ];

    const missing = await getPracticeItemById("nonexistent-item");
    expect(missing).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Practice problem not found." },
    });

    const archivedParent = await getPracticeItemById("prac-archived-topic");
    expect(archivedParent).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Practice problem not found." },
    });

    const valid = await getPracticeItemById("prac-arrays-med");
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.id).toBe("prac-arrays-med");
      expect(valid.data).not.toHaveProperty("reference_solution");
    }

    mockQueryState.rows = [
      makeItemRow({
        id: "prac-archived-item",
        topic_module_id: "dsa-arrays-hashing",
        status: "archived",
        archived_at: "2026-12-20T00:00:00Z",
        is_diagnostic: false,
        diagnostic_order: null,
      }),
    ];
    const archivedItem = await getPracticeItemById("prac-archived-item");
    expect(archivedItem).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Practice problem not found." },
    });

    mockQueryState.error = { message: "db error" };
    const dbErr = await getPracticeItemById("prac-arrays-med");
    expect(dbErr.ok).toBe(false);
    if (!dbErr.ok) {
      expect(dbErr.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Session ended." },
    });
    const unauth = await getPracticeItemById("prac-arrays-med");
    expect(unauth).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Session ended." },
    });
  });
});
