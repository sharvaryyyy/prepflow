import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertStudentOwnership } from "./audit";
import { AUTH_MESSAGES } from "./errors";
import { requireStudent } from "./require-student";
import type { ActionResult } from "./types";

function serviceUnavailable(): ActionResult<void> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    },
  };
}

function isUserNotFoundAuthError(error: {
  status?: number;
  code?: string;
}): boolean {
  return error.status === 404 || error.code === "user_not_found";
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

/**
 * Produces a deterministic `sha256:<hex>` identifier for anonymized `audit_events` rows.
 */
export function hashStudentIdForAudit(studentId: string): string {
  const normalized = studentId.trim().toLowerCase();
  const digest = createHash("sha256").update(normalized).digest("hex");
  return `sha256:${digest}`;
}

/**
 * Anonymizes `audit_events` for the authenticated confirmed student and deletes their
 * `auth.users` row (cascading `students`, `target_goals`, and `events`).
 *
 * Anonymization runs before `deleteUser()` so `ON DELETE SET NULL` never orphans
 * unhashed audit rows, and filters on the unhashed student ID so retries after a
 * failed `deleteUser()` call remain safe.
 */
export async function deleteStudentAccount(
  targetStudentId?: string
): Promise<ActionResult<void>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const authenticatedUserId = authResult.data.user.id.trim();
  const studentRowId = authResult.data.student.id.trim();

  if (!authenticatedUserId) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: AUTH_MESSAGES.sessionEnded,
      },
    };
  }

  const studentOwnership = await assertStudentOwnership({
    actorStudentId: authenticatedUserId,
    ownerStudentId: studentRowId,
    resourceType: "student",
    resourceId: studentRowId || "(empty)",
    metadata: { operation: "deleteStudentAccount" },
  });
  if (!studentOwnership.ok) {
    return studentOwnership;
  }

  if (targetStudentId !== undefined) {
    const trimmedTargetId =
      typeof targetStudentId === "string" ? targetStudentId.trim() : "";
    const targetOwnership = await assertStudentOwnership({
      actorStudentId: authenticatedUserId,
      ownerStudentId: trimmedTargetId,
      resourceType: "student",
      resourceId: trimmedTargetId || "(empty)",
      metadata: { operation: "deleteStudentAccount" },
    });
    if (!targetOwnership.ok) {
      return targetOwnership;
    }
  }

  const studentHash = hashStudentIdForAudit(authenticatedUserId);

  try {
    const admin = createAdminClient();

    const { error: actorAuditError } = await admin
      .from("audit_events")
      .update({
        actor_student_id: null,
        actor_hash: studentHash,
      })
      .eq("actor_student_id", authenticatedUserId);

    if (actorAuditError) {
      console.error(
        "deleteStudentAccount failed to anonymize actor audit rows:",
        actorAuditError
      );
      return serviceUnavailable();
    }

    const escapedUserId = escapeIlikePattern(authenticatedUserId);

    const { error: resourceAuditError } = await admin
      .from("audit_events")
      .update({
        resource_id: studentHash,
      })
      .eq("resource_type", "student")
      .ilike("resource_id", escapedUserId);

    if (resourceAuditError) {
      console.error(
        "deleteStudentAccount failed to anonymize student resource audit rows:",
        resourceAuditError
      );
      return serviceUnavailable();
    }

    const { error: deleteUserError } =
      await admin.auth.admin.deleteUser(authenticatedUserId);

    if (deleteUserError) {
      if (isUserNotFoundAuthError(deleteUserError)) {
        return { ok: true, data: undefined };
      }
      console.error(
        "deleteStudentAccount deleteUser failed:",
        deleteUserError
      );
      return serviceUnavailable();
    }

    return { ok: true, data: undefined };
  } catch (error) {
    console.error("deleteStudentAccount threw:", error);
    return serviceUnavailable();
  }
}
