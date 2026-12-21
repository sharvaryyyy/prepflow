import { beforeEach, describe, expect, test, vi } from "vitest";
import type { RoadmapItemWithTopic, RoadmapWithItems } from "@/modules/roadmap";

const { mockRequireStudent, mockFrom, mockPracticeItemsState } = vi.hoisted(
  () => ({
    mockRequireStudent: vi.fn(),
    mockFrom: vi.fn(),
    mockPracticeItemsState: {
      rows: [] as Array<{
        id: string;
        topic_module_id: string;
        status: string;
        archived_at: string | null;
      }>,
      error: null as { message: string } | null,
    },
  })
);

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
      if (table === "practice_items") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          is: () => chain,
          order: () => chain,
          range: async (from: number, to: number) => {
            if (mockPracticeItemsState.error) {
              return { data: null, error: mockPracticeItemsState.error };
            }
            return {
              data: mockPracticeItemsState.rows.slice(from, to + 1),
              error: null,
            };
          },
        };
        return chain;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

import { listPublishedPracticeItemCountsByTopic } from "@/modules/practice";
import { enrichRoadmapWithProgress } from "@/modules/roadmap";

function makeItem(
  id: string,
  topicModuleId: string,
  position: number,
  status: "locked" | "available" | "mastered" = "available",
  prioritySource: "diagnostic" | "self_rating" | "mock_weak" | "default" = "default"
): RoadmapItemWithTopic {
  return {
    id,
    roadmap_id: "rm-1",
    student_id: "u1",
    topic_module_id: topicModuleId,
    position,
    status,
    priority_source: prioritySource,
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
    topic: {
      id: topicModuleId,
      category: "dsa",
      title: `Title ${topicModuleId}`,
      description: "Topic description",
      sort_order: position * 10,
      estimated_minutes: 45,
      status: "published",
      archived_at: null,
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-15T00:00:00Z",
    },
  };
}

const BASE_ROADMAP: RoadmapWithItems = {
  roadmap: {
    id: "rm-1",
    student_id: "u1",
    target_goal_id: "goal-1",
    generation_mode: "diagnostic",
    generated_at: "2026-12-17T00:00:00Z",
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  },
  items: [
    makeItem("ri-1", "dsa-arrays-hashing", 1, "mastered", "diagnostic"),
    makeItem("ri-2", "dsa-binary-search", 2, "available", "mock_weak"),
    makeItem("ri-3", "core-cs-os", 3, "available", "default"),
    makeItem("ri-4", "dsa-graphs", 4, "locked", "default"),
  ],
};

describe("enrichRoadmapWithProgress", () => {
  test("computes 100% for mastered items, attempt % over distinct correct items for others, 0% defaults, open weak flags, and overall mastery", () => {
    const result = enrichRoadmapWithProgress({
      roadmap: BASE_ROADMAP,
      attempts: [
        // Duplicate correct attempts on same item count once; incorrect/unscored are ignored.
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "item-bs-1",
          is_correct: true,
          is_scored: true,
        },
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "item-bs-1",
          is_correct: true,
          is_scored: true,
        },
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "item-bs-2",
          is_correct: false,
          is_scored: true,
        },
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "item-bs-3",
          is_correct: true,
          is_scored: false,
        },
        {
          topic_module_id: "core-cs-os",
          practice_item_id: "item-os-1",
          is_correct: true,
          is_scored: true,
        },
      ],
      topicItemCounts: {
        "dsa-arrays-hashing": 4,
        "dsa-binary-search": 3,
        "core-cs-os": 0,
      },
      openFlags: [
        { topic_module_id: "dsa-binary-search", resolved_at: null },
        {
          topic_module_id: "core-cs-os",
          resolved_at: "2026-12-18T00:00:00Z",
        },
      ],
    });

    expect(result.masteredCount).toBe(1);
    expect(result.totalCount).toBe(4);
    expect(result.overallCompletionPercentage).toBe(25);

    expect(result.items[0]).toMatchObject({
      topic_module_id: "dsa-arrays-hashing",
      completionPercentage: 100,
      solvedItemsCount: 0,
      totalItemsCount: 4,
      hasOpenWeakFlag: false,
    });
    expect(result.items[1]).toMatchObject({
      topic_module_id: "dsa-binary-search",
      completionPercentage: 33,
      solvedItemsCount: 1,
      totalItemsCount: 3,
      hasOpenWeakFlag: true,
    });
    expect(result.items[2]).toMatchObject({
      topic_module_id: "core-cs-os",
      completionPercentage: 0,
      solvedItemsCount: 0,
      totalItemsCount: 0,
      hasOpenWeakFlag: false,
    });
    expect(result.items[3]).toMatchObject({
      topic_module_id: "dsa-graphs",
      completionPercentage: 0,
      solvedItemsCount: 0,
      totalItemsCount: 0,
      hasOpenWeakFlag: false,
    });
  });

  test("clamps solvedItemsCount to totalItemsCount when solved attempts include archived items", () => {
    const result = enrichRoadmapWithProgress({
      roadmap: BASE_ROADMAP,
      attempts: [
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "bs-1",
          is_correct: true,
          is_scored: true,
        },
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "bs-2",
          is_correct: true,
          is_scored: true,
        },
        {
          topic_module_id: "dsa-binary-search",
          practice_item_id: "bs-archived-3",
          is_correct: true,
          is_scored: true,
        },
      ],
      topicItemCounts: {
        "dsa-binary-search": 2,
      },
      openFlags: [],
    });

    expect(result.items[1]).toMatchObject({
      topic_module_id: "dsa-binary-search",
      solvedItemsCount: 2,
      totalItemsCount: 2,
      completionPercentage: 100,
    });
  });

  test("handles empty roadmap items without division by zero", () => {
    const emptyResult = enrichRoadmapWithProgress({
      roadmap: { roadmap: BASE_ROADMAP.roadmap, items: [] },
      attempts: [],
      topicItemCounts: {},
      openFlags: [],
    });

    expect(emptyResult.masteredCount).toBe(0);
    expect(emptyResult.totalCount).toBe(0);
    expect(emptyResult.overallCompletionPercentage).toBe(0);
    expect(emptyResult.items).toEqual([]);
  });
});

describe("listPublishedPracticeItemCountsByTopic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPracticeItemsState.rows = [];
    mockPracticeItemsState.error = null;
    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: {
        user: { id: "u1" },
        student: { id: "u1" },
      },
    });
  });

  test("propagates auth errors without querying database", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    const res = await listPublishedPracticeItemCountsByTopic();
    expect(res).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test("paginates and counts published non-archived items by topic_module_id", async () => {
    mockPracticeItemsState.rows = [
      ...Array.from({ length: 1001 }, (_, idx) => ({
        id: `item-${idx}`,
        topic_module_id: idx % 2 === 0 ? "dsa-arrays-hashing" : "core-cs-os",
        status: "published",
        archived_at: null,
      })),
      {
        id: "archived-1",
        topic_module_id: "dsa-arrays-hashing",
        status: "archived",
        archived_at: "2026-12-18T00:00:00Z",
      },
    ];

    const res = await listPublishedPracticeItemCountsByTopic();
    expect(res).toEqual({
      ok: true,
      data: {
        "dsa-arrays-hashing": 501,
        "core-cs-os": 500,
      },
    });
  });

  test("returns SERVICE_UNAVAILABLE on database error", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockPracticeItemsState.error = { message: "db down" };

    const res = await listPublishedPracticeItemCountsByTopic();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    errSpy.mockRestore();
  });
});
