import "server-only";
import { assertStudentOwnership } from "./audit";
import { requireStudent } from "./require-student";
import type { ActionResult, StudentRecord } from "./types";

/**
 * Reads a student profile by ID after verifying authentication, confirmation,
 * and explicit ownership. Cross-student reads record `authz_denied` and return `FORBIDDEN`.
 */
export async function getStudentById(
  studentId: string
): Promise<ActionResult<StudentRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof studentId === "string" ? studentId.trim() : "";
  const ownership = await assertStudentOwnership({
    actorStudentId: authResult.data.student.id,
    ownerStudentId: targetId,
    resourceType: "student",
    resourceId: targetId || "(empty)",
  });

  if (!ownership.ok) {
    return ownership;
  }

  return {
    ok: true,
    data: authResult.data.student,
  };
}
