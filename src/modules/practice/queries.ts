import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import { listTopicModules } from "@/modules/roadmap";
import type { PracticeItem, PracticeMcqOption } from "./types";

const SAFE_PRACTICE_ITEM_COLUMNS =
  "id, topic_module_id, title, prompt, format, difficulty, is_diagnostic, diagnostic_order, estimated_seconds, options, status, archived_at, source, license, created_at, updated_at";

function sanitizeOptions(raw: unknown): PracticeMcqOption[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .filter(
      (entry): entry is { id: string; text: string } =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as { id?: unknown }).id === "string" &&
        typeof (entry as { text?: unknown }).text === "string"
    )
    .map((entry) => ({
      id: entry.id,
      text: entry.text,
    }));
}

function toSafePracticeItem(row: PracticeItem): PracticeItem {
  return {
    id: row.id,
    topic_module_id: row.topic_module_id,
    title: row.title,
    prompt: row.prompt,
    format: row.format,
    difficulty: row.difficulty,
    is_diagnostic: row.is_diagnostic,
    diagnostic_order: row.diagnostic_order,
    estimated_seconds: row.estimated_seconds,
    options: sanitizeOptions(row.options),
    status: row.status,
    archived_at: row.archived_at,
    source: row.source,
    license: row.license,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Lists published diagnostic PracticeItems (without answer keys or solutions)
 * belonging to published TopicModules, ordered by `diagnostic_order`.
 */
export async function listDiagnosticPracticeItems(): Promise<
  ActionResult<PracticeItem[]>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const modulesResult = await listTopicModules();
  if (!modulesResult.ok) {
    return { ok: false, error: modulesResult.error };
  }

  const publishedModuleIds = new Set(modulesResult.data.map((mod) => mod.id));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_items")
    .select(SAFE_PRACTICE_ITEM_COLUMNS)
    .eq("is_diagnostic", true)
    .eq("status", "published")
    .is("archived_at", null)
    .order("diagnostic_order", { ascending: true })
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

  const items = (data as PracticeItem[])
    .filter(
      (row) =>
        row.is_diagnostic === true &&
        row.status === "published" &&
        row.archived_at === null &&
        publishedModuleIds.has(row.topic_module_id)
    )
    .map(toSafePracticeItem)
    .sort(
      (a, b) =>
        (a.diagnostic_order ?? Number.MAX_SAFE_INTEGER) -
          (b.diagnostic_order ?? Number.MAX_SAFE_INTEGER) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );

  return {
    ok: true,
    data: items,
  };
}
