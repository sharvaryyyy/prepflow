import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PracticeItem } from "@/modules/practice";
import type { TopicModule } from "@/modules/roadmap";

const {
  mockRequireStudent,
  mockListTopicModules,
  mockFrom,
  mockSelect,
  mockQueryState,
} = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockListTopicModules: vi.fn(),
  mockFrom: vi.fn(),
  mockSelect: vi.fn(),
  mockQueryState: {
    rows: [] as Array<Record<string, unknown>>,
    error: null as { message: string } | null,
    eqCalls: [] as Array<[string, unknown]>,
    isCalls: [] as Array<[string, unknown]>,
    orderCalls: [] as Array<[string, { ascending: boolean }]>,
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
      const chain = {
        select: (cols: string) => {
          mockSelect(cols);
          return chain;
        },
        eq: (col: string, val: unknown) => {
          mockQueryState.eqCalls.push([col, val]);
          return chain;
        },
        is: (col: string, val: unknown) => {
          mockQueryState.isCalls.push([col, val]);
          return chain;
        },
        order: (col: string, opts: { ascending: boolean }) => {
          mockQueryState.orderCalls.push([col, opts]);
          if (mockQueryState.orderCalls.length >= 2) {
            return Promise.resolve({
              data: mockQueryState.error ? null : mockQueryState.rows,
              error: mockQueryState.error,
            });
          }
          return chain;
        },
      };
      return chain;
    },
  }),
}));

import { listDiagnosticPracticeItems } from "@/modules/practice";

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
    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: PUBLISHED_MODULES,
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
