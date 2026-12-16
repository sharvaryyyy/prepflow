import { beforeEach, describe, expect, test, vi } from "vitest";
import type { TopicModule } from "@/modules/roadmap";

const { mockRequireStudent, mockFrom, mockQueryState } = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockFrom: vi.fn(),
  mockQueryState: {
    rows: [] as TopicModule[],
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

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      mockFrom(table);
      const chain = {
        select: () => chain,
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

import { listTopicModules } from "@/modules/roadmap";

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

function makeTopic(overrides: Partial<TopicModule>): TopicModule {
  return {
    id: "dsa-arrays-hashing",
    category: "dsa",
    title: "Arrays & Hashing",
    description: "Prefix sums and hash maps.",
    sort_order: 20,
    estimated_minutes: 90,
    status: "published",
    archived_at: null,
    source: "PrepFlow Original (Striver A-Z structure)",
    license: "CC-BY-4.0",
    created_at: "2026-12-15T00:00:00Z",
    updated_at: "2026-12-15T00:00:00Z",
    ...overrides,
  };
}

describe("listTopicModules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryState.rows = [];
    mockQueryState.error = null;
    mockQueryState.eqCalls = [];
    mockQueryState.isCalls = [];
    mockQueryState.orderCalls = [];
    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
  });

  test("propagates UNAUTHORIZED and EMAIL_UNCONFIRMED without querying topic_modules", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    const unauth = await listTopicModules();
    expect(unauth).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(mockFrom).not.toHaveBeenCalled();

    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "EMAIL_UNCONFIRMED",
        message: "Confirm your email first.",
      },
    });

    const unconfirmed = await listTopicModules();
    expect(unconfirmed.ok).toBe(false);
    if (!unconfirmed.ok) {
      expect(unconfirmed.error.code).toBe("EMAIL_UNCONFIRMED");
    }
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test("returns published topics sorted by sort_order and filters out archived topics", async () => {
    mockQueryState.rows = [
      makeTopic({
        id: "core-cs-os",
        category: "core_cs",
        title: "Operating Systems",
        sort_order: 200,
      }),
      makeTopic({
        id: "dsa-archived",
        category: "dsa",
        title: "Archived Topic",
        sort_order: 5,
        status: "archived",
        archived_at: "2026-12-15T01:00:00Z",
      }),
      makeTopic({
        id: "dsa-stale-timestamp",
        category: "dsa",
        title: "Stale Archived At",
        sort_order: 6,
        status: "published",
        archived_at: "2026-12-15T01:00:00Z",
      }),
      makeTopic({
        id: "dsa-basics-complexity",
        category: "dsa",
        title: "Basics & Complexity",
        sort_order: 10,
      }),
    ];

    const result = await listTopicModules();

    expect(mockFrom).toHaveBeenCalledWith("topic_modules");
    expect(mockQueryState.eqCalls).toContainEqual(["status", "published"]);
    expect(mockQueryState.isCalls).toContainEqual(["archived_at", null]);
    expect(mockQueryState.orderCalls[0]).toEqual([
      "sort_order",
      { ascending: true },
    ]);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.map((m) => m.id)).toEqual([
        "dsa-basics-complexity",
        "core-cs-os",
      ]);
    }
  });

  test("supports optional category filter and rejects invalid categories", async () => {
    mockQueryState.rows = [
      makeTopic({ id: "dsa-arrays-hashing", category: "dsa", sort_order: 20 }),
      makeTopic({
        id: "aptitude-ratios",
        category: "aptitude",
        sort_order: 300,
      }),
    ];

    const filtered = await listTopicModules({ category: "aptitude" });
    expect(mockQueryState.eqCalls).toContainEqual(["category", "aptitude"]);
    expect(filtered.ok).toBe(true);
    if (filtered.ok) {
      expect(filtered.data.map((m) => m.id)).toEqual(["aptitude-ratios"]);
    }

    const invalid = await listTopicModules({
      category: "invalid_category" as never,
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("VALIDATION_ERROR");
    }
  });

  test("returns SERVICE_UNAVAILABLE when the database query fails", async () => {
    mockQueryState.error = { message: "connection timeout" };

    const result = await listTopicModules();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("SERVICE_UNAVAILABLE");
    }
  });
});
