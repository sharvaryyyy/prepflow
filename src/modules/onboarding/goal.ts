import "server-only";
import { createClient } from "@/lib/supabase/server";
import { assertStudentOwnership } from "./audit";
import { AUTH_MESSAGES } from "./errors";
import { requireStudent } from "./require-student";
import type {
  ActionResult,
  SaveTargetGoalInput,
  TargetGoalRecord,
} from "./types";
import {
  MAX_TARGET_COMPANIES_LENGTH,
  normalizeTimezone,
  validateTargetGoalInput,
} from "./validation";

const TARGET_GOAL_SELECT_COLUMNS =
  "id, student_id, role_track, target_tier, target_companies, target_date, status, created_at, updated_at";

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

function validationError<T>(
  fieldErrors: Record<string, string>
): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the highlighted fields.",
      fieldErrors,
    },
  };
}

function mapSaveTargetGoalValidationError(
  message: string | undefined
): ActionResult<TargetGoalRecord> | null {
  const lower = (message ?? "").toLowerCase();
  if (lower.includes("target date is required")) {
    return validationError({ targetDate: "Choose a target date." });
  }
  if (lower.includes("target date")) {
    return validationError({ targetDate: "Choose a date after today." });
  }
  if (lower.includes("target tier")) {
    return validationError({ targetTier: "Choose your target tier." });
  }
  if (lower.includes("target companies")) {
    return validationError({
      targetCompanies: `Target companies must be ${MAX_TARGET_COMPANIES_LENGTH} characters or fewer.`,
    });
  }
  if (lower.includes("role track")) {
    return validationError({
      roleTrack: "PrepFlow v1 supports SWE and tech tracks only.",
    });
  }
  return null;
}

/**
 * Returns the student's current active TargetGoal after transitioning any elapsed
 * active goal (`target_date <= current_date` in the student's timezone) to `expired`.
 */
export async function getActiveTargetGoal(): Promise<
  ActionResult<TargetGoalRecord | null>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc("get_active_target_goal")
      .maybeSingle();

    if (error) {
      console.error("getActiveTargetGoal failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: (data as TargetGoalRecord | null) ?? null,
    };
  } catch (error) {
    console.error("getActiveTargetGoal threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a TargetGoal by ID after authenticating, expiring elapsed goals on read,
 * and enforcing explicit resource ownership (`assertStudentOwnership`).
 */
export async function getTargetGoalById(
  goalId: string
): Promise<ActionResult<TargetGoalRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof goalId === "string" ? goalId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "target_goal",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
  }

  try {
    const supabase = await createClient();
    const { error: expireError } = await supabase.rpc(
      "expire_elapsed_target_goals"
    );
    if (expireError) {
      console.error("expire_elapsed_target_goals failed:", expireError);
      return serviceUnavailable();
    }

    const { data, error } = await supabase
      .from("target_goals")
      .select(TARGET_GOAL_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getTargetGoalById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as TargetGoalRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "target_goal",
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
    console.error("getTargetGoalById threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Validates and commits a new `active` TargetGoal (superseding any existing `active` goal)
 * and captures the student's IANA timezone once on first save (`AD-13`).
 */
export async function saveTargetGoal(
  input: SaveTargetGoalInput
): Promise<ActionResult<TargetGoalRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return validationError({
      targetTier: "Choose your target tier.",
      targetDate: "Choose a target date.",
    });
  }

  const { student } = authResult.data;
  const effectiveTimezone = student.timezone_captured_at
    ? normalizeTimezone(student.timezone)
    : normalizeTimezone(input.timezone);

  const validation = validateTargetGoalInput(input, effectiveTimezone);
  if (!validation.ok) {
    return validationError(validation.fieldErrors);
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc("save_target_goal", {
        p_role_track: validation.value.roleTrack,
        p_target_tier: validation.value.targetTier,
        p_target_companies: validation.value.targetCompanies,
        p_target_date: validation.value.targetDate,
        p_timezone: validation.value.timezone,
      })
      .single();

    if (error || !data) {
      if (error?.code === "22023") {
        const mapped = mapSaveTargetGoalValidationError(error.message);
        if (mapped) {
          return mapped;
        }
      }

      console.error("saveTargetGoal rpc failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: data as TargetGoalRecord,
    };
  } catch (error) {
    console.error("saveTargetGoal threw:", error);
    return serviceUnavailable();
  }
}
