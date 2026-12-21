import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  assertStudentOwnership,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import type { PracticeAttemptRecord, PracticeAttemptSource } from "./types";

export const PRACTICE_ATTEMPT_SELECT_COLUMNS =
  "id, student_id, practice_item_id, topic_module_id, source, format, difficulty, selected_option_id, is_correct, is_scored, is_self_reported, timezone, idempotency_key, batch_idempotency_key, attempted_at, created_at";

const PRACTICE_ATTEMPTS_PAGE_SIZE = 1000;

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

/**
 * Lists the authenticated student's PracticeAttempts with optional filters.
 */
export async function listMyPracticeAttempts(options?: {
  source?: PracticeAttemptSource;
  sinceIso?: string;
  isScored?: boolean;
}): Promise<ActionResult<PracticeAttemptRecord[]>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const allRows: PracticeAttemptRecord[] = [];
    let offset = 0;

    while (true) {
      let query = supabase
        .from("practice_attempts")
        .select(PRACTICE_ATTEMPT_SELECT_COLUMNS)
        .eq("student_id", authResult.data.student.id);

      if (options?.source) {
        query = query.eq("source", options.source);
      }
      if (options?.sinceIso) {
        query = query.gte("attempted_at", options.sinceIso);
      }
      if (options?.isScored !== undefined) {
        query = query.eq("is_scored", options.isScored);
      }

      const { data, error } = await query
        .order("attempted_at", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + PRACTICE_ATTEMPTS_PAGE_SIZE - 1);

      if (error || !Array.isArray(data)) {
        console.error("listMyPracticeAttempts failed:", error);
        return serviceUnavailable();
      }

      const page = data as PracticeAttemptRecord[];
      allRows.push(...page);

      if (page.length < PRACTICE_ATTEMPTS_PAGE_SIZE) {
        break;
      }

      offset += PRACTICE_ATTEMPTS_PAGE_SIZE;
    }

    return {
      ok: true,
      data: allRows,
    };
  } catch (error) {
    console.error("listMyPracticeAttempts threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a PracticeAttempt by ID with explicit resource ownership enforcement (`AD-7`).
 */
export async function getPracticeAttemptById(
  attemptId: string
): Promise<ActionResult<PracticeAttemptRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof attemptId === "string" ? attemptId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "practice_attempt",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("practice_attempts")
      .select(PRACTICE_ATTEMPT_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getPracticeAttemptById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as PracticeAttemptRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "practice_attempt",
      resourceId: targetId,
    });

    if (!ownership.ok) {
      return ownership;
    }

    return {
      ok: true,
      data: row!,
    };
  } catch (error) {
    console.error("getPracticeAttemptById threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Returns whether the authenticated student has committed diagnostic attempts.
 */
export async function hasCompletedDiagnostic(): Promise<ActionResult<boolean>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("practice_attempts")
      .select("id")
      .eq("student_id", authResult.data.student.id)
      .eq("source", "diagnostic")
      .limit(1);

    if (error || !Array.isArray(data)) {
      console.error("hasCompletedDiagnostic failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: data.length > 0,
    };
  } catch (error) {
    console.error("hasCompletedDiagnostic threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Counts published, non-archived PracticeItems grouped by `topic_module_id`.
 * Lives in `practice/attempts.ts` without importing `@/modules/roadmap` to avoid module cycles.
 */
export async function listPublishedPracticeItemCountsByTopic(): Promise<
  ActionResult<Record<string, number>>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const counts: Record<string, number> = {};
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from("practice_items")
        .select("id, topic_module_id, status, archived_at")
        .eq("status", "published")
        .is("archived_at", null)
        .order("id", { ascending: true })
        .range(offset, offset + PRACTICE_ATTEMPTS_PAGE_SIZE - 1);

      if (error || !Array.isArray(data)) {
        console.error("listPublishedPracticeItemCountsByTopic failed:", error);
        return serviceUnavailable();
      }

      for (const row of data as Array<{
        id: string;
        topic_module_id: string;
        status?: string;
        archived_at?: string | null;
      }>) {
        if (
          row.status === "published" &&
          row.archived_at === null &&
          typeof row.topic_module_id === "string" &&
          row.topic_module_id.length > 0
        ) {
          counts[row.topic_module_id] = (counts[row.topic_module_id] ?? 0) + 1;
        }
      }

      if (data.length < PRACTICE_ATTEMPTS_PAGE_SIZE) {
        break;
      }

      offset += PRACTICE_ATTEMPTS_PAGE_SIZE;
    }

    return {
      ok: true,
      data: counts,
    };
  } catch (error) {
    console.error("listPublishedPracticeItemCountsByTopic threw:", error);
    return serviceUnavailable();
  }
}
