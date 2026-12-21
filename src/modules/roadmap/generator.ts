import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  getActiveTargetGoal,
  listMySkillProfileEntries,
  requireStudent,
  type ActionResult,
  type SkillProfileEntryRecord,
  type TargetGoalRecord,
} from "@/modules/onboarding";
import { listMyPracticeAttempts } from "@/modules/practice/attempts";
import type { PracticeAttemptRecord } from "@/modules/practice/types";
import { computePersonalizedRoadmapOrder } from "./prioritizer";
import {
  attachTopicsToRoadmapItems,
  listTopicModules,
  ROADMAP_ITEM_SELECT_COLUMNS,
  ROADMAP_SELECT_COLUMNS,
} from "./queries";
import type {
  ComputePersonalizedRoadmapOrderResult,
  RoadmapItemRecord,
  RoadmapRecord,
  RoadmapWithItems,
  TopicModule,
} from "./types";

type CommitRoadmapRpcPayload = {
  roadmap?: RoadmapRecord | null;
  items?: RoadmapItemRecord[] | null;
};

function serviceUnavailable<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    },
  };
}

function isRawRoadmapInSync(
  existingRoadmap: RoadmapRecord,
  rawItems: readonly RoadmapItemRecord[],
  targetGoalId: string,
  expected: ComputePersonalizedRoadmapOrderResult
): boolean {
  if (existingRoadmap.target_goal_id !== targetGoalId) {
    return false;
  }
  if (existingRoadmap.generation_mode !== expected.generationMode) {
    return false;
  }
  if (rawItems.length !== expected.items.length) {
    return false;
  }

  const expectedTopicSet = new Set(expected.items.map((i) => i.topic_module_id));
  const seenTopics = new Set<string>();
  for (const item of rawItems) {
    if (!expectedTopicSet.has(item.topic_module_id)) {
      return false;
    }
    if (seenTopics.has(item.topic_module_id)) {
      return false;
    }
    seenTopics.add(item.topic_module_id);
  }

  // If weak-topic boosts from mocks exist, preserve that fine-grained ordering once mode & coverage match.
  const hasMockWeakItems = rawItems.some(
    (item) => item.priority_source === "mock_weak"
  );
  if (hasMockWeakItems) {
    return true;
  }

  const sortedRaw = [...rawItems].sort(
    (a, b) => Number(a.position) - Number(b.position)
  );
  for (let i = 0; i < expected.items.length; i += 1) {
    const currentItem = sortedRaw[i];
    const expectedItem = expected.items[i];
    if (
      currentItem.topic_module_id !== expectedItem.topic_module_id ||
      Number(currentItem.position) !== expectedItem.position ||
      currentItem.priority_source !== expectedItem.priority_source
    ) {
      return false;
    }
  }

  return true;
}

async function fetchGenerationInputs(): Promise<
  ActionResult<{
    modules: TopicModule[];
    diagnosticAttempts: PracticeAttemptRecord[];
    skillProfileEntries: SkillProfileEntryRecord[];
  }>
> {
  const [modulesRes, attemptsRes, skillProfileRes] = await Promise.all([
    listTopicModules(),
    listMyPracticeAttempts({ source: "diagnostic", isScored: true }),
    listMySkillProfileEntries(),
  ]);

  if (!modulesRes.ok) {
    return { ok: false, error: modulesRes.error };
  }
  if (!attemptsRes.ok) {
    return { ok: false, error: attemptsRes.error };
  }
  if (!skillProfileRes.ok) {
    return { ok: false, error: skillProfileRes.error };
  }

  return {
    ok: true,
    data: {
      modules: modulesRes.data,
      diagnosticAttempts: attemptsRes.data,
      skillProfileEntries: skillProfileRes.data,
    },
  };
}

async function fetchExistingRawRoadmap(
  studentId: string,
  targetGoalId: string
): Promise<
  ActionResult<{
    roadmap: RoadmapRecord;
    items: RoadmapItemRecord[];
  } | null>
> {
  try {
    const supabase = await createClient();
    const { data: roadmapData, error: roadmapError } = await supabase
      .from("roadmaps")
      .select(ROADMAP_SELECT_COLUMNS)
      .eq("student_id", studentId)
      .eq("target_goal_id", targetGoalId)
      .maybeSingle();

    if (roadmapError) {
      console.error("fetchExistingRawRoadmap lookup failed:", roadmapError);
      return serviceUnavailable();
    }

    const existingRoadmap = (roadmapData as RoadmapRecord | null) ?? null;
    if (!existingRoadmap) {
      return { ok: true, data: null };
    }

    const { data: rawItemsData, error: rawItemsError } = await supabase
      .from("roadmap_items")
      .select(ROADMAP_ITEM_SELECT_COLUMNS)
      .eq("roadmap_id", existingRoadmap.id)
      .eq("student_id", studentId)
      .order("position", { ascending: true })
      .order("id", { ascending: true });

    if (rawItemsError || !Array.isArray(rawItemsData)) {
      console.error("fetchExistingRawRoadmap items failed:", rawItemsError);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: {
        roadmap: existingRoadmap,
        items: rawItemsData as RoadmapItemRecord[],
      },
    };
  } catch (error) {
    console.error("fetchExistingRawRoadmap threw:", error);
    return serviceUnavailable();
  }
}

async function commitComputedRoadmap(
  activeGoal: TargetGoalRecord,
  expected: ComputePersonalizedRoadmapOrderResult,
  modules: readonly TopicModule[]
): Promise<ActionResult<RoadmapWithItems>> {
  if (expected.items.length === 0) {
    return serviceUnavailable();
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("commit_student_roadmap", {
      p_target_goal_id: activeGoal.id,
      p_generation_mode: expected.generationMode,
      p_items: expected.items,
    });

    if (error || !data) {
      if (error?.code === "42501") {
        return {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: AUTH_MESSAGES.sessionEnded,
          },
        };
      }
      if (error?.code === "22023") {
        const lower = (error.message ?? "").toLowerCase();
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: lower.includes("active target goal")
              ? "Set your target role and date before generating a roadmap."
              : "Unable to generate your roadmap. Try again.",
          },
        };
      }
      console.error("commit_student_roadmap rpc failed:", error);
      return serviceUnavailable();
    }

    const payload = data as CommitRoadmapRpcPayload;
    if (!payload.roadmap || !Array.isArray(payload.items)) {
      console.error("commit_student_roadmap returned unexpected payload:", data);
      return serviceUnavailable();
    }

    const attached = attachTopicsToRoadmapItems(payload.items, modules);
    if (!attached || attached.length !== expected.items.length) {
      console.error(
        "commit_student_roadmap returned items missing canonical topic metadata or mismatched count"
      );
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: {
        roadmap: payload.roadmap,
        items: attached,
      },
    };
  } catch (error) {
    console.error("commitComputedRoadmap threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Computes and atomically commits a personalized `Roadmap` for the student's
 * active `TargetGoal` via `commit_student_roadmap`. Preserves existing `mock_weak`
 * boosts when mode and canonical topic coverage are unchanged, and preserves any
 * `'mastered'` topic statuses across generations.
 */
export async function generateOrSyncMyRoadmap(): Promise<
  ActionResult<RoadmapWithItems>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const goalResult = await getActiveTargetGoal();
  if (!goalResult.ok) {
    return { ok: false, error: goalResult.error };
  }
  if (!goalResult.data) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before generating a roadmap.",
      },
    };
  }

  const activeGoal = goalResult.data;
  const [existingRes, inputsResult] = await Promise.all([
    fetchExistingRawRoadmap(authResult.data.student.id, activeGoal.id),
    fetchGenerationInputs(),
  ]);

  if (!existingRes.ok) {
    return { ok: false, error: existingRes.error };
  }
  if (!inputsResult.ok) {
    return { ok: false, error: inputsResult.error };
  }

  const expected = computePersonalizedRoadmapOrder({
    targetTier: activeGoal.target_tier,
    modules: inputsResult.data.modules,
    diagnosticAttempts: inputsResult.data.diagnosticAttempts,
    skillProfileEntries: inputsResult.data.skillProfileEntries,
  });

  if (
    existingRes.data &&
    existingRes.data.items.some((i) => i.priority_source === "mock_weak") &&
    isRawRoadmapInSync(
      existingRes.data.roadmap,
      existingRes.data.items,
      activeGoal.id,
      expected
    )
  ) {
    const attached = attachTopicsToRoadmapItems(
      existingRes.data.items,
      inputsResult.data.modules
    );
    if (attached) {
      return {
        ok: true,
        data: {
          roadmap: existingRes.data.roadmap,
          items: attached,
        },
      };
    }
  }

  return commitComputedRoadmap(activeGoal, expected, inputsResult.data.modules);
}

/**
 * Idempotently returns the student's active `Roadmap` if its `generation_mode`,
 * goal binding, and inputs are current, or generates/syncs cleanly when missing
 * or upgradable (e.g., `default` -> `self_rating` / `diagnostic`) or when
 * canonical topics change. Returns `null` when the student has no active `TargetGoal`.
 */
export async function ensureMyRoadmap(options?: {
  activeGoal?: TargetGoalRecord;
}): Promise<ActionResult<RoadmapWithItems | null>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  let activeGoal: TargetGoalRecord | null = null;
  if (
    options?.activeGoal &&
    options.activeGoal.student_id === authResult.data.student.id &&
    options.activeGoal.status === "active"
  ) {
    activeGoal = options.activeGoal;
  } else if (!options?.activeGoal) {
    const goalResult = await getActiveTargetGoal();
    if (!goalResult.ok) {
      return { ok: false, error: goalResult.error };
    }
    activeGoal = goalResult.data;
  }

  if (!activeGoal) {
    return { ok: true, data: null };
  }

  try {
    const [existingRes, inputsResult] = await Promise.all([
      fetchExistingRawRoadmap(authResult.data.student.id, activeGoal.id),
      fetchGenerationInputs(),
    ]);

    if (!existingRes.ok) {
      return { ok: false, error: existingRes.error };
    }
    if (!inputsResult.ok) {
      return { ok: false, error: inputsResult.error };
    }

    const expected = computePersonalizedRoadmapOrder({
      targetTier: activeGoal.target_tier,
      modules: inputsResult.data.modules,
      diagnosticAttempts: inputsResult.data.diagnosticAttempts,
      skillProfileEntries: inputsResult.data.skillProfileEntries,
    });

    if (
      existingRes.data &&
      isRawRoadmapInSync(
        existingRes.data.roadmap,
        existingRes.data.items,
        activeGoal.id,
        expected
      )
    ) {
      const attached = attachTopicsToRoadmapItems(
        existingRes.data.items,
        inputsResult.data.modules
      );
      if (attached) {
        return {
          ok: true,
          data: {
            roadmap: existingRes.data.roadmap,
            items: attached,
          },
        };
      }
    }

    return commitComputedRoadmap(
      activeGoal,
      expected,
      inputsResult.data.modules
    );
  } catch (error) {
    console.error("ensureMyRoadmap threw:", error);
    return serviceUnavailable();
  }
}
