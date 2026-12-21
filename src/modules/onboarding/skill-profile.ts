import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ReadinessScoreRecord } from "@/modules/readiness/types";
import { AUTH_MESSAGES } from "./errors";
import { requireStudent } from "./require-student";
import type {
  ActionResult,
  SkillProfileEntryRecord,
  SkipDiagnosticInput,
  StudentRecord,
} from "./types";
import { validateSkipDiagnosticInput } from "./validation";

const SKILL_PROFILE_SELECT_COLUMNS =
  "id, student_id, category, level, source, created_at, updated_at";

function serviceUnavailable<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    },
  };
}

function saveFailed<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: "Couldn't save. Check your connection and try again.",
    },
  };
}

function mapSkipRpcValidationError(
  message: string | undefined
): ActionResult<{
  skillProfile: SkillProfileEntryRecord[];
  readiness: ReadinessScoreRecord;
}> | null {
  const lower = (message ?? "").toLowerCase();
  if (lower.includes("active target goal")) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before starting the diagnostic.",
      },
    };
  }
  if (lower.includes("already completed")) {
    return {
      ok: false,
      error: {
        code: "DIAGNOSTIC_ALREADY_COMPLETED",
        message: "You already completed the baseline diagnostic.",
      },
    };
  }
  if (lower.includes("dsa")) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fieldErrors: { dsa: "Choose your comfort level." },
      },
    };
  }
  if (lower.includes("core_cs")) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fieldErrors: { core_cs: "Choose your comfort level." },
      },
    };
  }
  if (lower.includes("aptitude")) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fieldErrors: { aptitude: "Choose your comfort level." },
      },
    };
  }
  return null;
}

/**
 * Lists the authenticated student's category self-rating `skill_profile_entries`.
 */
export async function listMySkillProfileEntries(): Promise<
  ActionResult<SkillProfileEntryRecord[]>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("skill_profile_entries")
      .select(SKILL_PROFILE_SELECT_COLUMNS)
      .eq("student_id", authResult.data.student.id)
      .order("category", { ascending: true });

    if (error || !Array.isArray(data)) {
      console.error("listMySkillProfileEntries failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: data as SkillProfileEntryRecord[],
    };
  } catch (error) {
    console.error("listMySkillProfileEntries threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Saves category self-ratings (`dsa`, `core_cs`, `aptitude`), keeps `ReadinessScore`
 * `uncalibrated`, and transitions `students.status` from `'onboarding'` to `'active'`.
 */
export async function skipDiagnostic(
  input: SkipDiagnosticInput
): Promise<
  ActionResult<{
    skillProfile: SkillProfileEntryRecord[];
    readiness: ReadinessScoreRecord;
  }>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const validation = validateSkipDiagnosticInput(input);
  if (!validation.ok) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Choose a comfort level for each area.",
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  try {
    const supabase = await createClient();
    const { data: readinessRow, error: rpcError } = await supabase
      .rpc("skip_diagnostic_onboarding", {
        p_dsa_level: validation.value.dsa,
        p_core_cs_level: validation.value.core_cs,
        p_aptitude_level: validation.value.aptitude,
      })
      .single();

    if (rpcError || !readinessRow) {
      if (rpcError?.code === "22023") {
        const mapped = mapSkipRpcValidationError(rpcError.message);
        if (mapped) return mapped;
      }
      console.error("skipDiagnostic rpc failed:", rpcError);
      return saveFailed();
    }

    const entriesRes = await listMySkillProfileEntries();
    if (!entriesRes.ok) {
      return { ok: false, error: entriesRes.error };
    }

    const rawReadiness = readinessRow as ReadinessScoreRecord;
    const normalizedReadiness: ReadinessScoreRecord = {
      ...rawReadiness,
      score:
        rawReadiness.score === null || rawReadiness.score === undefined
          ? null
          : Number(rawReadiness.score),
      scored_attempts_count: Number(rawReadiness.scored_attempts_count),
      topic_modules_count: Number(rawReadiness.topic_modules_count),
      topic_breakdown:
        rawReadiness.topic_breakdown &&
        typeof rawReadiness.topic_breakdown === "object"
          ? rawReadiness.topic_breakdown
          : {},
    };

    return {
      ok: true,
      data: {
        skillProfile: entriesRes.data,
        readiness: normalizedReadiness,
      },
    };
  } catch (error) {
    console.error("skipDiagnostic threw:", error);
    return saveFailed();
  }
}

/**
 * Transitions `students.status` from `'onboarding'` to `'active'` after diagnostic
 * attempts and initial `ReadinessScore` have been committed in Postgres (`INV-1`).
 */
export async function completeDiagnosticOnboarding(): Promise<
  ActionResult<StudentRecord>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc("complete_diagnostic_onboarding")
      .single();

    if (error || !data) {
      console.error("completeDiagnosticOnboarding rpc failed:", error);
      return saveFailed();
    }

    return {
      ok: true,
      data: data as StudentRecord,
    };
  } catch (error) {
    console.error("completeDiagnosticOnboarding threw:", error);
    return saveFailed();
  }
}
