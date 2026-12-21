import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  assertStudentOwnership,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import {
  normalizeReadinessScoreRow,
  normalizeReadinessSnapshotRow,
  READINESS_SCORE_SELECT_COLUMNS,
  READINESS_SNAPSHOT_SELECT_COLUMNS,
} from "./scoring";
import type { ReadinessScoreRecord, ReadinessSnapshotRecord } from "./types";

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
 * Returns the authenticated student's current `ReadinessScore` row, or `null` if none exists yet.
 */
export async function getMyReadinessScore(): Promise<
  ActionResult<ReadinessScoreRecord | null>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("readiness_scores")
      .select(READINESS_SCORE_SELECT_COLUMNS)
      .eq("student_id", authResult.data.student.id)
      .maybeSingle();

    if (error) {
      console.error("getMyReadinessScore failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: data ? normalizeReadinessScoreRow(data as ReadinessScoreRecord) : null,
    };
  } catch (error) {
    console.error("getMyReadinessScore threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a `ReadinessScore` by ID after checking ownership (`AD-7`).
 */
export async function getReadinessScoreById(
  readinessScoreId: string
): Promise<ActionResult<ReadinessScoreRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId =
    typeof readinessScoreId === "string" ? readinessScoreId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "readiness_score",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("readiness_scores")
      .select(READINESS_SCORE_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getReadinessScoreById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as ReadinessScoreRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "readiness_score",
      resourceId: targetId,
    });

    if (!ownership.ok) {
      return ownership;
    }

    return {
      ok: true,
      data: normalizeReadinessScoreRow(row!),
    };
  } catch (error) {
    console.error("getReadinessScoreById threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a `ReadinessSnapshot` by ID after checking ownership (`AD-7`).
 */
export async function getReadinessSnapshotById(
  snapshotId: string
): Promise<ActionResult<ReadinessSnapshotRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof snapshotId === "string" ? snapshotId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "readiness_snapshot",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("readiness_snapshots")
      .select(READINESS_SNAPSHOT_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getReadinessSnapshotById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as ReadinessSnapshotRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "readiness_snapshot",
      resourceId: targetId,
    });

    if (!ownership.ok) {
      return ownership;
    }

    return {
      ok: true,
      data: normalizeReadinessSnapshotRow(row!),
    };
  } catch (error) {
    console.error("getReadinessSnapshotById threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Lists the authenticated student's `ReadinessSnapshot` history ordered newest first.
 */
export async function listMyReadinessSnapshots(): Promise<
  ActionResult<ReadinessSnapshotRecord[]>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("readiness_snapshots")
      .select(READINESS_SNAPSHOT_SELECT_COLUMNS)
      .eq("student_id", authResult.data.student.id)
      .order("recorded_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) {
      console.error("listMyReadinessSnapshots failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: (data as ReadinessSnapshotRecord[]).map(normalizeReadinessSnapshotRow),
    };
  } catch (error) {
    console.error("listMyReadinessSnapshots threw:", error);
    return serviceUnavailable();
  }
}
