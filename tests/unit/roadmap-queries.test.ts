import { beforeEach, describe, expect, test, vi } from "vitest";
import type {
  RoadmapItemRecord,
  RoadmapRecord,
  TopicModule,
} from "@/modules/roadmap";

const {
  mockRequireStudent,
  mockAssertStudentOwnership,
  mockGetActiveTargetGoal,
  mockListMySkillProfileEntries,
  mockListMyPracticeAttempts,
  mockFrom,
  mockRpc,
  mockQueryState,
} = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockAssertStudentOwnership: vi.fn(),
  mockGetActiveTargetGoal: vi.fn(),
  mockListMySkillProfileEntries: vi.fn(),
  mockListMyPracticeAttempts: vi.fn(),
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  mockQueryState: {
    rows: [] as TopicModule[],
    error: null as { message: string } | null,
    eqCalls: [] as Array<[string, unknown]>,
    isCalls: [] as Array<[string, unknown]>,
    orderCalls: [] as Array<[string, { ascending: boolean }]>,
    roadmapRow: null as RoadmapRecord | null,
    roadmapError: null as { message: string } | null,
    roadmapItemRow: null as RoadmapItemRecord | null,
    roadmapItemsRows: [] as RoadmapItemRecord[],
    roadmapItemsError: null as { message: string } | null,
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
    assertStudentOwnership: mockAssertStudentOwnership,
    getActiveTargetGoal: mockGetActiveTargetGoal,
    listMySkillProfileEntries: mockListMySkillProfileEntries,
  };
});

vi.mock("@/modules/practice/attempts", () => ({
  listMyPracticeAttempts: mockListMyPracticeAttempts,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mockRpc,
    from: (table: string) => {
      mockFrom(table);
      if (table === "topic_modules") {
        let topicOrderCount = 0;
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
            topicOrderCount += 1;
            if (topicOrderCount >= 2) {
              return Promise.resolve({
                data: mockQueryState.error ? null : mockQueryState.rows,
                error: mockQueryState.error,
              });
            }
            return chain;
          },
        };
        return chain;
      }

      if (table === "roadmaps") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: async () => ({
            data: mockQueryState.roadmapError ? null : mockQueryState.roadmapRow,
            error: mockQueryState.roadmapError,
          }),
        };
        return chain;
      }

      if (table === "roadmap_items") {
        let itemOrderCount = 0;
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: async () => ({
            data: mockQueryState.roadmapItemsError
              ? null
              : mockQueryState.roadmapItemRow,
            error: mockQueryState.roadmapItemsError,
          }),
          order: () => {
            itemOrderCount += 1;
            if (itemOrderCount >= 2) {
              return Promise.resolve({
                data: mockQueryState.roadmapItemsError
                  ? null
                  : mockQueryState.roadmapItemsRows,
                error: mockQueryState.roadmapItemsError,
              });
            }
            return chain;
          },
        };
        return chain;
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

import {
  ensureMyRoadmap,
  generateOrSyncMyRoadmap,
  getMyActiveRoadmap,
  getRoadmapById,
  getRoadmapItemById,
  listTopicModules,
  loadRoadmapItemsWithTopics,
} from "@/modules/roadmap";

const STUDENT_ID = "11111111-1111-1111-1111-111111111111";
const GOAL_ID = "22222222-2222-2222-2222-222222222222";
const ROADMAP_ID = "33333333-3333-3333-3333-333333333333";
const ITEM_1_ID = "44444444-4444-4444-4444-444444444444";
const ITEM_2_ID = "55555555-5555-5555-5555-555555555555";

const AUTH_STUDENT = {
  ok: true as const,
  data: {
    user: { id: STUDENT_ID },
    student: {
      id: STUDENT_ID,
      display_name: "Aarav",
      status: "onboarding" as const,
      timezone: "Asia/Kolkata",
      timezone_captured_at: null,
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-15T00:00:00Z",
    },
  },
};

const ACTIVE_GOAL = {
  id: GOAL_ID,
  student_id: STUDENT_ID,
  role_track: "swe_tech" as const,
  target_tier: "faang_big_tech" as const,
  target_companies: "Google",
  target_date: "2027-06-01",
  status: "active" as const,
  created_at: "2026-12-16T00:00:00Z",
  updated_at: "2026-12-16T00:00:00Z",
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

function makeRoadmap(overrides: Partial<RoadmapRecord> = {}): RoadmapRecord {
  return {
    id: ROADMAP_ID,
    student_id: STUDENT_ID,
    target_goal_id: GOAL_ID,
    generation_mode: "default",
    generated_at: "2026-12-17T00:00:00Z",
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
    ...overrides,
  };
}

function makeRoadmapItem(
  overrides: Partial<RoadmapItemRecord> = {}
): RoadmapItemRecord {
  return {
    id: ITEM_1_ID,
    roadmap_id: ROADMAP_ID,
    student_id: STUDENT_ID,
    topic_module_id: "dsa-basics-complexity",
    position: 1,
    status: "available",
    priority_source: "default",
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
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

describe("roadmap queries and generator", () => {
  const sampleModules = [
    makeTopic({
      id: "dsa-basics-complexity",
      category: "dsa",
      title: "Basics & Time-Space Complexity",
      sort_order: 10,
    }),
    makeTopic({
      id: "core-cs-os",
      category: "core_cs",
      title: "Operating Systems",
      sort_order: 200,
    }),
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryState.rows = sampleModules;
    mockQueryState.error = null;
    mockQueryState.eqCalls = [];
    mockQueryState.isCalls = [];
    mockQueryState.orderCalls = [];
    mockQueryState.roadmapRow = null;
    mockQueryState.roadmapError = null;
    mockQueryState.roadmapItemRow = null;
    mockQueryState.roadmapItemsRows = [];
    mockQueryState.roadmapItemsError = null;

    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
    mockGetActiveTargetGoal.mockResolvedValue({ ok: true, data: ACTIVE_GOAL });
    mockListMyPracticeAttempts.mockResolvedValue({ ok: true, data: [] });
    mockListMySkillProfileEntries.mockResolvedValue({ ok: true, data: [] });
    mockAssertStudentOwnership.mockImplementation(
      async ({
        actorStudentId,
        ownerStudentId,
      }: {
        actorStudentId: string;
        ownerStudentId: string;
      }) => {
        if (
          actorStudentId &&
          ownerStudentId &&
          actorStudentId.toLowerCase() === ownerStudentId.toLowerCase()
        ) {
          return { ok: true as const, data: undefined };
        }
        return {
          ok: false as const,
          error: {
            code: "FORBIDDEN",
            message: "We couldn't find that page.",
          },
        };
      }
    );
  });

  test("getMyActiveRoadmap returns null without active goal or roadmap, and returns ordered RoadmapWithItems when present", async () => {
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    expect(await getMyActiveRoadmap()).toEqual({ ok: true, data: null });

    expect(await getMyActiveRoadmap()).toEqual({ ok: true, data: null });

    mockQueryState.roadmapRow = makeRoadmap();
    mockQueryState.roadmapItemsRows = [
      makeRoadmapItem({
        id: ITEM_2_ID,
        topic_module_id: "core-cs-os",
        position: 2,
      }),
      makeRoadmapItem({
        id: ITEM_1_ID,
        topic_module_id: "dsa-basics-complexity",
        position: 1,
      }),
    ];

    const res = await getMyActiveRoadmap();
    expect(res.ok).toBe(true);
    if (res.ok && res.data) {
      expect(res.data.roadmap.id).toBe(ROADMAP_ID);
      expect(res.data.items.map((i) => i.topic_module_id)).toEqual([
        "dsa-basics-complexity",
        "core-cs-os",
      ]);
      expect(res.data.items[0]?.topic.title).toBe(
        "Basics & Time-Space Complexity"
      );
    }
  });

  test("getRoadmapById and getRoadmapItemById enforce assertStudentOwnership for invalid/cross-student IDs", async () => {
    const badRoadmapId = await getRoadmapById("not-a-uuid");
    expect(badRoadmapId).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAssertStudentOwnership).toHaveBeenCalledWith({
      actorStudentId: STUDENT_ID,
      ownerStudentId: "",
      resourceType: "roadmap",
      resourceId: "not-a-uuid",
    });

    mockQueryState.roadmapRow = makeRoadmap({
      student_id: "99999999-9999-9999-9999-999999999999",
    });
    const otherRoadmap = await getRoadmapById(ROADMAP_ID);
    expect(otherRoadmap).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    mockQueryState.roadmapRow = makeRoadmap();
    mockQueryState.roadmapItemsRows = [makeRoadmapItem()];
    const ownRoadmap = await getRoadmapById(ROADMAP_ID);
    expect(ownRoadmap.ok).toBe(true);

    const badItemId = await getRoadmapItemById("bad-item-id");
    expect(badItemId).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAssertStudentOwnership).toHaveBeenCalledWith({
      actorStudentId: STUDENT_ID,
      ownerStudentId: "",
      resourceType: "roadmap_item",
      resourceId: "bad-item-id",
    });

    const emptyRoadmapId = await getRoadmapById("   ");
    expect(emptyRoadmapId).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAssertStudentOwnership).toHaveBeenCalledWith({
      actorStudentId: STUDENT_ID,
      ownerStudentId: "",
      resourceType: "roadmap",
      resourceId: "(empty)",
    });

    const emptyItemId = await getRoadmapItemById("");
    expect(emptyItemId).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAssertStudentOwnership).toHaveBeenCalledWith({
      actorStudentId: STUDENT_ID,
      ownerStudentId: "",
      resourceType: "roadmap_item",
      resourceId: "(empty)",
    });

    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(await getRoadmapById(ROADMAP_ID)).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(await getRoadmapItemById(ITEM_1_ID)).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    mockQueryState.roadmapItemRow = null;
    const missingItem = await getRoadmapItemById(ITEM_1_ID);
    expect(missingItem).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    mockQueryState.roadmapItemRow = makeRoadmapItem();
    const ownItem = await getRoadmapItemById(ITEM_1_ID);
    expect(ownItem.ok).toBe(true);
    if (ownItem.ok) {
      expect(ownItem.data.topic.id).toBe("dsa-basics-complexity");
    }
  });

  test("generateOrSyncMyRoadmap validates active goal and commits via commit_student_roadmap RPC", async () => {
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    const noGoal = await generateOrSyncMyRoadmap();
    expect(noGoal.ok).toBe(false);
    if (!noGoal.ok) {
      expect(noGoal.error.code).toBe("VALIDATION_ERROR");
    }
    expect(mockRpc).not.toHaveBeenCalled();

    const committedRoadmap = makeRoadmap({ generation_mode: "default" });
    const committedItems = [
      makeRoadmapItem({
        id: ITEM_1_ID,
        topic_module_id: "dsa-basics-complexity",
        position: 1,
      }),
      makeRoadmapItem({
        id: ITEM_2_ID,
        topic_module_id: "core-cs-os",
        position: 2,
      }),
    ];
    mockRpc.mockResolvedValueOnce({
      data: { roadmap: committedRoadmap, items: committedItems },
      error: null,
    });

    const okRes = await generateOrSyncMyRoadmap();
    expect(mockRpc).toHaveBeenCalledWith("commit_student_roadmap", {
      p_target_goal_id: GOAL_ID,
      p_generation_mode: "default",
      p_items: [
        {
          topic_module_id: "dsa-basics-complexity",
          position: 1,
          priority_source: "default",
          status: "available",
        },
        {
          topic_module_id: "core-cs-os",
          position: 2,
          priority_source: "default",
          status: "available",
        },
      ],
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.items).toHaveLength(2);
    }

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "50000", message: "db error" },
    });
    const rpcErr = await generateOrSyncMyRoadmap();
    expect(rpcErr.ok).toBe(false);
    if (!rpcErr.ok) {
      expect(rpcErr.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    errSpy.mockRestore();
  });

  test("ensureMyRoadmap returns existing roadmap when in sync, and upgrades when missing or mode upgrades", async () => {
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    expect(await ensureMyRoadmap()).toEqual({ ok: true, data: null });

    // Existing roadmap matches expected default order -> no RPC call.
    mockQueryState.roadmapRow = makeRoadmap({ generation_mode: "default" });
    mockQueryState.roadmapItemsRows = [
      makeRoadmapItem({
        id: ITEM_1_ID,
        topic_module_id: "dsa-basics-complexity",
        position: 1,
        priority_source: "default",
      }),
      makeRoadmapItem({
        id: ITEM_2_ID,
        topic_module_id: "core-cs-os",
        position: 2,
        priority_source: "default",
      }),
    ];

    const existingOk = await ensureMyRoadmap();
    expect(existingOk.ok).toBe(true);
    expect(mockRpc).not.toHaveBeenCalled();

    // Existing roadmap is default, but student now has skill profile -> upgrades to self_rating.
    mockListMySkillProfileEntries.mockResolvedValueOnce({
      ok: true,
      data: [
        {
          id: "sp-1",
          student_id: STUDENT_ID,
          category: "core_cs",
          level: "beginner",
          source: "diagnostic_skip",
          created_at: "2026-12-17T00:00:00Z",
          updated_at: "2026-12-17T00:00:00Z",
        },
        {
          id: "sp-2",
          student_id: STUDENT_ID,
          category: "dsa",
          level: "confident",
          source: "diagnostic_skip",
          created_at: "2026-12-17T00:00:00Z",
          updated_at: "2026-12-17T00:00:00Z",
        },
      ],
    });
    mockRpc.mockResolvedValueOnce({
      data: {
        roadmap: makeRoadmap({ generation_mode: "self_rating" }),
        items: [
          makeRoadmapItem({
            id: ITEM_2_ID,
            topic_module_id: "core-cs-os",
            position: 1,
            priority_source: "self_rating",
          }),
          makeRoadmapItem({
            id: ITEM_1_ID,
            topic_module_id: "dsa-basics-complexity",
            position: 2,
            priority_source: "self_rating",
          }),
        ],
      },
      error: null,
    });

    const upgraded = await ensureMyRoadmap();
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(upgraded.ok).toBe(true);
    if (upgraded.ok && upgraded.data) {
      expect(upgraded.data.roadmap.generation_mode).toBe("self_rating");
      expect(upgraded.data.items.map((i) => i.topic_module_id)).toEqual([
        "core-cs-os",
        "dsa-basics-complexity",
      ]);
    }
  });

  test("loadRoadmapItemsWithTopics enforces requireStudent and UUID validation", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(await loadRoadmapItemsWithTopics(ROADMAP_ID)).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    const invalid = await loadRoadmapItemsWithTopics("not-a-uuid", sampleModules);
    expect(invalid).toEqual({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Invalid roadmap ID." },
    });
  });

  test("ensureMyRoadmap heals item order drift and archived topics, and preserves mock_weak boosts alongside generateOrSyncMyRoadmap", async () => {
    // 1. Item drift (out-of-order items for default mode) triggers commit_student_roadmap heal.
    mockQueryState.roadmapRow = makeRoadmap({ generation_mode: "default" });
    mockQueryState.roadmapItemsRows = [
      makeRoadmapItem({
        id: ITEM_2_ID,
        topic_module_id: "core-cs-os",
        position: 1,
        priority_source: "default",
      }),
      makeRoadmapItem({
        id: ITEM_1_ID,
        topic_module_id: "dsa-basics-complexity",
        position: 2,
        priority_source: "default",
      }),
    ];
    mockRpc.mockResolvedValueOnce({
      data: {
        roadmap: makeRoadmap({ generation_mode: "default" }),
        items: [
          makeRoadmapItem({
            id: ITEM_1_ID,
            topic_module_id: "dsa-basics-complexity",
            position: 1,
          }),
          makeRoadmapItem({
            id: ITEM_2_ID,
            topic_module_id: "core-cs-os",
            position: 2,
          }),
        ],
      },
      error: null,
    });

    const healedDrift = await ensureMyRoadmap({ activeGoal: ACTIVE_GOAL });
    expect(mockGetActiveTargetGoal).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(healedDrift.ok).toBe(true);

    // 2. Archived topic in existing roadmap_items does not throw; ensureMyRoadmap heals via commit_student_roadmap.
    mockRpc.mockClear();
    mockQueryState.roadmapItemsRows = [
      makeRoadmapItem({
        id: ITEM_1_ID,
        topic_module_id: "dsa-basics-complexity",
        position: 1,
      }),
      makeRoadmapItem({
        id: ITEM_2_ID,
        topic_module_id: "archived-old-topic",
        position: 2,
      }),
    ];
    mockRpc.mockResolvedValueOnce({
      data: {
        roadmap: makeRoadmap({ generation_mode: "default" }),
        items: [
          makeRoadmapItem({
            id: ITEM_1_ID,
            topic_module_id: "dsa-basics-complexity",
            position: 1,
          }),
          makeRoadmapItem({
            id: ITEM_2_ID,
            topic_module_id: "core-cs-os",
            position: 2,
          }),
        ],
      },
      error: null,
    });

    const healedArchived = await ensureMyRoadmap({ activeGoal: ACTIVE_GOAL });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(healedArchived.ok).toBe(true);

    // 3. Existing mock_weak boosts are preserved by both ensureMyRoadmap and generateOrSyncMyRoadmap.
    mockRpc.mockClear();
    mockQueryState.roadmapItemsRows = [
      makeRoadmapItem({
        id: ITEM_2_ID,
        topic_module_id: "core-cs-os",
        position: 1,
        priority_source: "mock_weak",
      }),
      makeRoadmapItem({
        id: ITEM_1_ID,
        topic_module_id: "dsa-basics-complexity",
        position: 2,
        priority_source: "default",
      }),
    ];

    const ensuredMockWeak = await ensureMyRoadmap({ activeGoal: ACTIVE_GOAL });
    const syncedMockWeak = await generateOrSyncMyRoadmap();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(ensuredMockWeak.ok).toBe(true);
    expect(syncedMockWeak.ok).toBe(true);
    if (syncedMockWeak.ok) {
      expect(syncedMockWeak.data.items[0]?.priority_source).toBe("mock_weak");
    }
  });

  test("generateOrSyncMyRoadmap maps 42501, sanitizes 22023 messages, and rejects truncated RPC items", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "Not authenticated" },
    });
    expect(await generateOrSyncMyRoadmap()).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended. Log in again to continue." },
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "Active target goal not found for student" },
    });
    expect(await generateOrSyncMyRoadmap()).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before generating a roadmap.",
      },
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "internal constraint details leaked" },
    });
    expect(await generateOrSyncMyRoadmap()).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Unable to generate your roadmap. Try again.",
      },
    });

    mockRpc.mockResolvedValueOnce({
      data: {
        roadmap: makeRoadmap(),
        items: [makeRoadmapItem()], // truncated (1 instead of 2)
      },
      error: null,
    });
    const truncated = await generateOrSyncMyRoadmap();
    expect(truncated.ok).toBe(false);
    if (!truncated.ok) {
      expect(truncated.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    errSpy.mockRestore();
  });
});
