import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  assertStudentOwnership,
  getActiveTargetGoal,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import {
  TOPIC_MODULE_CATEGORIES,
  type ListTopicModulesOptions,
  type RoadmapItemRecord,
  type RoadmapItemWithTopic,
  type RoadmapRecord,
  type RoadmapWithItems,
  type TopicModule,
} from "./types";

const TOPIC_MODULE_SELECT_COLUMNS =
  "id, category, title, description, sort_order, estimated_minutes, status, archived_at, source, license, created_at, updated_at";

export const ROADMAP_SELECT_COLUMNS =
  "id, student_id, target_goal_id, generation_mode, generated_at, created_at, updated_at";

export const ROADMAP_ITEM_SELECT_COLUMNS =
  "id, roadmap_id, student_id, topic_module_id, position, status, priority_source, created_at, updated_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function serviceUnavailable<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    },
  };
}

function toTopicModule(row: TopicModule): TopicModule {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    sort_order: row.sort_order,
    estimated_minutes: row.estimated_minutes,
    status: row.status,
    archived_at: row.archived_at,
    source: row.source,
    license: row.license,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Attaches canonical `TopicModule` metadata to raw `RoadmapItemRecord` rows
 * and returns them sorted by ascending `position`. Returns `null` if any
 * referenced canonical topic is missing.
 */
export function attachTopicsToRoadmapItems(
  items: readonly RoadmapItemRecord[],
  modules: readonly TopicModule[]
): RoadmapItemWithTopic[] | null {
  const topicById = new Map<string, TopicModule>();
  for (const mod of modules) {
    topicById.set(mod.id, mod);
  }

  const sorted = [...items].sort(
    (a, b) => a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );

  const attached: RoadmapItemWithTopic[] = [];
  for (const item of sorted) {
    const topic = topicById.get(item.topic_module_id);
    if (!topic) {
      return null;
    }
    attached.push({
      ...item,
      position: Number(item.position),
      topic,
    });
  }

  return attached;
}

/**
 * Lists published canonical TopicModules ordered by `sort_order`.
 * Requires an authenticated, email-confirmed student session.
 */
export async function listTopicModules(
  options?: ListTopicModulesOptions
): Promise<ActionResult<TopicModule[]>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const category = options?.category;
  if (category !== undefined && !TOPIC_MODULE_CATEGORIES.includes(category)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid topic module category.",
      },
    };
  }

  const supabase = await createClient();
  let query = supabase
    .from("topic_modules")
    .select(TOPIC_MODULE_SELECT_COLUMNS)
    .eq("status", "published")
    .is("archived_at", null);

  if (category !== undefined) {
    query = query.eq("category", category);
  }

  const { data, error } = await query
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  if (error || !Array.isArray(data)) {
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }

  const modules = (data as TopicModule[])
    .filter(
      (row) =>
        row.status === "published" &&
        row.archived_at === null &&
        (category === undefined || row.category === category)
    )
    .map(toTopicModule)
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );

  return {
    ok: true,
    data: modules,
  };
}

/**
 * Loads ordered `RoadmapItemWithTopic[]` for a known roadmap ID owned by the
 * authenticated student.
 */
export async function loadRoadmapItemsWithTopics(
  roadmapId: string,
  prefetchedModules?: readonly TopicModule[]
): Promise<ActionResult<RoadmapItemWithTopic[]>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetRoadmapId = typeof roadmapId === "string" ? roadmapId.trim() : "";
  if (!UUID_PATTERN.test(targetRoadmapId)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid roadmap ID.",
      },
    };
  }

  try {
    const supabase = await createClient();
    const [itemsResult, modulesResult] = await Promise.all([
      supabase
        .from("roadmap_items")
        .select(ROADMAP_ITEM_SELECT_COLUMNS)
        .eq("roadmap_id", targetRoadmapId)
        .eq("student_id", authResult.data.student.id)
        .order("position", { ascending: true })
        .order("id", { ascending: true }),
      prefetchedModules
        ? Promise.resolve({
            ok: true as const,
            data: [...prefetchedModules],
          })
        : listTopicModules(),
    ]);

    if (itemsResult.error || !Array.isArray(itemsResult.data)) {
      console.error("loadRoadmapItemsWithTopics failed:", itemsResult.error);
      return serviceUnavailable();
    }
    if (!modulesResult.ok) {
      return { ok: false, error: modulesResult.error };
    }

    const attached = attachTopicsToRoadmapItems(
      itemsResult.data as RoadmapItemRecord[],
      modulesResult.data
    );
    if (!attached) {
      console.error(
        "loadRoadmapItemsWithTopics encountered missing canonical topic for roadmap:",
        targetRoadmapId
      );
      return serviceUnavailable();
    }

    return { ok: true, data: attached };
  } catch (error) {
    console.error("loadRoadmapItemsWithTopics threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Returns the authenticated student's persisted `Roadmap` (and ordered items)
 * for their current active `TargetGoal`, or `null` if no active goal or roadmap exists.
 */
export async function getMyActiveRoadmap(): Promise<
  ActionResult<RoadmapWithItems | null>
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
    return { ok: true, data: null };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("roadmaps")
      .select(ROADMAP_SELECT_COLUMNS)
      .eq("student_id", authResult.data.student.id)
      .eq("target_goal_id", goalResult.data.id)
      .maybeSingle();

    if (error) {
      console.error("getMyActiveRoadmap failed:", error);
      return serviceUnavailable();
    }

    const roadmap = (data as RoadmapRecord | null) ?? null;
    if (!roadmap) {
      return { ok: true, data: null };
    }

    const itemsResult = await loadRoadmapItemsWithTopics(roadmap.id);
    if (!itemsResult.ok) {
      return { ok: false, error: itemsResult.error };
    }

    return {
      ok: true,
      data: {
        roadmap,
        items: itemsResult.data,
      },
    };
  } catch (error) {
    console.error("getMyActiveRoadmap threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a `Roadmap` by ID after authenticating and enforcing explicit resource
 * ownership (`assertStudentOwnership`, `AD-7`, `INV-3`).
 */
export async function getRoadmapById(
  roadmapId: string
): Promise<ActionResult<RoadmapWithItems>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof roadmapId === "string" ? roadmapId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "roadmap",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("roadmaps")
      .select(ROADMAP_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getRoadmapById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as RoadmapRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "roadmap",
      resourceId: targetId,
    });

    if (!ownership.ok) {
      return ownership;
    }

    const itemsResult = await loadRoadmapItemsWithTopics(row!.id);
    if (!itemsResult.ok) {
      return { ok: false, error: itemsResult.error };
    }

    return {
      ok: true,
      data: {
        roadmap: row!,
        items: itemsResult.data,
      },
    };
  } catch (error) {
    console.error("getRoadmapById threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a `RoadmapItem` by ID after authenticating and enforcing explicit
 * resource ownership (`assertStudentOwnership`, `AD-7`, `INV-3`).
 */
export async function getRoadmapItemById(
  roadmapItemId: string
): Promise<ActionResult<RoadmapItemWithTopic>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof roadmapItemId === "string" ? roadmapItemId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "roadmap_item",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("roadmap_items")
      .select(ROADMAP_ITEM_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getRoadmapItemById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as RoadmapItemRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "roadmap_item",
      resourceId: targetId,
    });

    if (!ownership.ok) {
      return ownership;
    }

    const modulesResult = await listTopicModules();
    if (!modulesResult.ok) {
      return { ok: false, error: modulesResult.error };
    }

    const attached = attachTopicsToRoadmapItems([row!], modulesResult.data);
    if (!attached || attached.length === 0) {
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: attached[0],
    };
  } catch (error) {
    console.error("getRoadmapItemById threw:", error);
    return serviceUnavailable();
  }
}
