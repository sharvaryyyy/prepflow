import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import {
  TOPIC_MODULE_CATEGORIES,
  type ListTopicModulesOptions,
  type TopicModule,
} from "./types";

const TOPIC_MODULE_SELECT_COLUMNS =
  "id, category, title, description, sort_order, estimated_minutes, status, archived_at, source, license, created_at, updated_at";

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
