import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { AUTH_MESSAGES } from "./errors";
import type { ActionResult, AuditResourceType } from "./types";

export type RecordAuthzDeniedInput = {
  actorStudentId: string;
  resourceType: AuditResourceType;
  resourceId: string;
  metadata?: Record<string, unknown>;
};

export type AssertStudentOwnershipInput = {
  actorStudentId: string;
  ownerStudentId: string;
  resourceType: AuditResourceType;
  resourceId: string;
  metadata?: Record<string, unknown>;
};

function trimString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Inserts an immutable `authz_denied` record via the service-role admin client.
 * Never throws so callers can always surface `FORBIDDEN` even if audit logging fails.
 */
export async function recordAuthzDenied(
  input: RecordAuthzDeniedInput
): Promise<boolean> {
  const actorStudentId = trimString(input.actorStudentId);
  const resourceId = trimString(input.resourceId);

  if (!actorStudentId || !resourceId) {
    console.error("recordAuthzDenied called with missing actorStudentId or resourceId");
    return false;
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("audit_events").insert({
      event_type: "authz_denied",
      actor_student_id: actorStudentId,
      resource_type: input.resourceType,
      resource_id: resourceId,
      metadata: input.metadata ?? {},
    });

    if (error) {
      console.error("recordAuthzDenied insert failed:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("recordAuthzDenied failed:", error);
    return false;
  }
}

/**
 * Verifies that `actorStudentId` owns the target resource; logs `authz_denied`
 * and returns a generic `FORBIDDEN` result on mismatch.
 */
export async function assertStudentOwnership(
  input: AssertStudentOwnershipInput
): Promise<ActionResult<void>> {
  const actorId = trimString(input.actorStudentId);
  const ownerId = trimString(input.ownerStudentId);

  if (actorId && ownerId && actorId.toLowerCase() === ownerId.toLowerCase()) {
    return { ok: true, data: undefined };
  }

  await recordAuthzDenied({
    actorStudentId: actorId,
    resourceType: input.resourceType,
    resourceId: trimString(input.resourceId) || "(empty)",
    metadata: input.metadata,
  });

  return {
    ok: false,
    error: {
      code: "FORBIDDEN",
      message: AUTH_MESSAGES.forbidden,
    },
  };
}
