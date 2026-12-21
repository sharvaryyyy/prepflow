import { beforeEach, describe, expect, test, vi } from "vitest";
import type { RoadmapItemRecord, WeakTopicFlagRecord } from "@/modules/roadmap";

const {
  mockRequireStudent,
  mockAssertStudentOwnership,
  mockLogTelemetryEvent,
  mockRevalidatePath,
  mockRpc,
  mockFrom,
  mockFlagState,
} = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
  mockAssertStudentOwnership: vi.fn(),
  mockLogTelemetryEvent: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
  mockFlagState: {
    openFlags: [] as WeakTopicFlagRecord[],
    singleFlag: null as WeakTopicFlagRecord | null,
    error: null as { message: string } | null,
  },
}));

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/modules/onboarding", async () => {
  const actual = await vi.importActual<typeof import("@/modules/onboarding")>(
    "@/modules/onboarding"
  );
  return {
    ...actual,
    requireStudent: mockRequireStudent,
    assertStudentOwnership: mockAssertStudentOwnership,
    logTelemetryEvent: mockLogTelemetryEvent,
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mockRpc,
    from: (table: string) => {
      mockFrom(table);
      if (table === "weak_topic_flags") {
        let orderCount = 0;
        const chain = {
          select: () => chain,
          eq: () => chain,
          is: () => chain,
          maybeSingle: async () => ({
            data: mockFlagState.error ? null : mockFlagState.singleFlag,
            error: mockFlagState.error,
          }),
          order: () => {
            orderCount += 1;
            if (orderCount >= 2) {
              return Promise.resolve({
                data: mockFlagState.error ? null : mockFlagState.openFlags,
                error: mockFlagState.error,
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
  enqueueRecovery,
  getWeakTopicFlagById,
  listMyOpenWeakTopicFlags,
} from "@/modules/roadmap";
import { toggleRoadmapMilestoneAction } from "@/modules/roadmap/actions";

const STUDENT_ID = "11111111-1111-1111-1111-111111111111";
const FLAG_ID = "22222222-2222-2222-2222-222222222222";
const ITEM_ID = "33333333-3333-3333-3333-333333333333";
const MOCK_ATTEMPT_ID = "44444444-4444-4444-4444-444444444444";

const AUTH_STUDENT = {
  ok: true as const,
  data: {
    user: { id: STUDENT_ID },
    student: {
      id: STUDENT_ID,
      display_name: "Aarav",
      status: "active" as const,
      timezone: "Asia/Kolkata",
      timezone_captured_at: "2026-12-16T00:00:00Z",
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    },
  },
};

function makeFlag(
  overrides: Partial<WeakTopicFlagRecord> = {}
): WeakTopicFlagRecord {
  return {
    id: FLAG_ID,
    student_id: STUDENT_ID,
    topic_module_id: "core-cs-os",
    source_mock_attempt_id: null,
    flagged_at: "2026-12-21T00:00:00Z",
    resolved_at: null,
    created_at: "2026-12-21T00:00:00Z",
    updated_at: "2026-12-21T00:00:00Z",
    ...overrides,
  };
}

function makeRoadmapItem(
  overrides: Partial<RoadmapItemRecord> = {}
): RoadmapItemRecord {
  return {
    id: ITEM_ID,
    roadmap_id: "55555555-5555-5555-5555-555555555555",
    student_id: STUDENT_ID,
    topic_module_id: "core-cs-os",
    position: 1,
    status: "available",
    priority_source: "mock_weak",
    created_at: "2026-12-21T00:00:00Z",
    updated_at: "2026-12-21T00:00:00Z",
    ...overrides,
  };
}

describe("roadmap recovery and mastery actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFlagState.openFlags = [];
    mockFlagState.singleFlag = null;
    mockFlagState.error = null;
    mockRequireStudent.mockResolvedValue(AUTH_STUDENT);
    mockLogTelemetryEvent.mockResolvedValue({ ok: true, data: undefined });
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

  test("enqueueRecovery validates input, promotes weak topic via RPC, emits weak_topic_flagged once for new flags, and skips telemetry on duplicates", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(await enqueueRecovery({ topicModuleId: "core-cs-os" })).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    expect(mockRpc).not.toHaveBeenCalled();

    const emptyTopic = await enqueueRecovery({ topicModuleId: "   " });
    expect(emptyTopic.ok).toBe(false);
    if (!emptyTopic.ok) {
      expect(emptyTopic.error.code).toBe("VALIDATION_ERROR");
    }

    const badAttempt = await enqueueRecovery({
      topicModuleId: "core-cs-os",
      sourceMockAttemptId: "not-a-uuid",
    });
    expect(badAttempt).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid source mock attempt ID.",
      },
    });

    const blankAttempt = await enqueueRecovery({
      topicModuleId: "core-cs-os",
      sourceMockAttemptId: "   ",
    });
    expect(blankAttempt).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid source mock attempt ID.",
      },
    });

    const nonStringAttempt = await enqueueRecovery({
      topicModuleId: "core-cs-os",
      sourceMockAttemptId: 123 as never,
    });
    expect(nonStringAttempt).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid source mock attempt ID.",
      },
    });
    expect(mockRpc).not.toHaveBeenCalled();

    const newFlag = makeFlag({ source_mock_attempt_id: MOCK_ATTEMPT_ID });
    const promotedItem = makeRoadmapItem();
    mockRpc.mockResolvedValueOnce({
      data: {
        flag: newFlag,
        roadmap_item: promotedItem,
        deduplicated: false,
      },
      error: null,
    });

    const firstRes = await enqueueRecovery({
      topicModuleId: "core-cs-os",
      sourceMockAttemptId: MOCK_ATTEMPT_ID,
    });
    expect(mockRpc).toHaveBeenCalledWith("enqueue_weak_topic_recovery", {
      p_topic_module_id: "core-cs-os",
      p_source_mock_attempt_id: MOCK_ATTEMPT_ID,
    });
    expect(mockLogTelemetryEvent).toHaveBeenCalledTimes(1);
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("weak_topic_flagged", {
      topic_module_id: "core-cs-os",
      source_mock_attempt_id: MOCK_ATTEMPT_ID,
    });
    expect(firstRes).toEqual({
      ok: true,
      data: {
        flag: newFlag,
        roadmapItem: promotedItem,
        deduplicated: false,
      },
    });

    // Duplicate call preserves open flag and does not emit telemetry again.
    mockLogTelemetryEvent.mockClear();
    mockRpc.mockResolvedValueOnce({
      data: {
        flag: newFlag,
        roadmap_item: promotedItem,
        deduplicated: true,
      },
      error: null,
    });

    const dupRes = await enqueueRecovery({ topicModuleId: "core-cs-os" });
    expect(dupRes.ok).toBe(true);
    if (dupRes.ok) {
      expect(dupRes.data.deduplicated).toBe(true);
    }
    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();
  });

  test("enqueueRecovery maps RPC 22023 errors to VALIDATION_ERROR and tolerates telemetry failure", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "Topic module not found" },
    });
    const badTopic = await enqueueRecovery({ topicModuleId: "missing-topic" });
    expect(badTopic).toEqual({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Topic module not found." },
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "Active roadmap not found" },
    });
    const noRoadmap = await enqueueRecovery({ topicModuleId: "core-cs-os" });
    expect(noRoadmap).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Active roadmap not found.",
      },
    });

    mockRpc.mockResolvedValueOnce({
      data: {
        flag: makeFlag(),
        roadmap_item: makeRoadmapItem(),
        deduplicated: false,
      },
      error: null,
    });
    mockLogTelemetryEvent.mockRejectedValueOnce(new Error("telemetry down"));
    const okDespiteTelemetry = await enqueueRecovery({
      topicModuleId: "core-cs-os",
    });
    expect(okDespiteTelemetry.ok).toBe(true);

    errSpy.mockRestore();
  });

  test("listMyOpenWeakTopicFlags and getWeakTopicFlagById enforce auth and INV-3 ownership", async () => {
    const openFlag = makeFlag();
    mockFlagState.openFlags = [openFlag];
    const listRes = await listMyOpenWeakTopicFlags();
    expect(listRes).toEqual({ ok: true, data: [openFlag] });

    const invalidIdRes = await getWeakTopicFlagById("not-a-uuid");
    expect(invalidIdRes).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(mockAssertStudentOwnership).toHaveBeenCalledWith({
      actorStudentId: STUDENT_ID,
      ownerStudentId: "",
      resourceType: "weak_topic_flag",
      resourceId: "not-a-uuid",
    });

    mockFlagState.singleFlag = makeFlag({
      student_id: "99999999-9999-9999-9999-999999999999",
    });
    const otherOwnerRes = await getWeakTopicFlagById(FLAG_ID);
    expect(otherOwnerRes).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    mockFlagState.singleFlag = openFlag;
    const ownFlagRes = await getWeakTopicFlagById(FLAG_ID);
    expect(ownFlagRes).toEqual({ ok: true, data: openFlag });
  });

  test("toggleRoadmapMilestoneAction validates inputs, commits mastery via RPC, revalidates paths, and handles errors", async () => {
    const invalid = await toggleRoadmapMilestoneAction({
      roadmapItemId: "bad-id",
      mastered: true,
    });
    expect(invalid).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid roadmap milestone request.",
      },
    });
    expect(mockRpc).not.toHaveBeenCalled();

    const masteredRow = makeRoadmapItem({ status: "mastered" });
    mockRpc.mockResolvedValueOnce({ data: masteredRow, error: null });

    const okRes = await toggleRoadmapMilestoneAction({
      roadmapItemId: ITEM_ID,
      mastered: true,
    });
    expect(mockRpc).toHaveBeenCalledWith("set_roadmap_item_mastery", {
      p_roadmap_item_id: ITEM_ID,
      p_mastered: true,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/roadmap");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/workspace");
    expect(okRes).toEqual({ ok: true, data: masteredRow });

    mockRevalidatePath.mockClear();
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "Locked roadmap item cannot be toggled" },
    });
    const lockedRes = await toggleRoadmapMilestoneAction({
      roadmapItemId: ITEM_ID,
      mastered: true,
    });
    expect(lockedRes).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Locked roadmap item cannot be toggled.",
      },
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "50000", message: "db error" },
    });
    const dbErrRes = await toggleRoadmapMilestoneAction({
      roadmapItemId: ITEM_ID,
      mastered: false,
    });
    expect(dbErrRes.ok).toBe(false);
    if (!dbErrRes.ok) {
      expect(dbErrRes.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
