import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  assertStudentOwnership,
  logTelemetryEvent,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import type {
  EnqueueRecoveryInput,
  EnqueueRecoveryResult,
  RoadmapItemRecord,
  WeakTopicFlagRecord,
} from "./types";

export const WEAK_TOPIC_FLAG_SELECT_COLUMNS =
  "id, student_id, topic_module_id, source_mock_attempt_id, flagged_at, resolved_at, created_at, updated_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type EnqueueWeakTopicRecoveryRpcPayload = {
  flag?: WeakTopicFlagRecord | null;
  roadmap_item?: RoadmapItemRecord | null;
  deduplicated?: boolean;
};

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
 * Flags a weak topic and promotes it to position `1` (`'available'`, `'mock_weak'`)
 * on the student's active roadmap via `enqueue_weak_topic_recovery`.
 * Deduplicates open `(student_id, topic_module_id)` flags and emits `weak_topic_flagged`
 * telemetry best-effort only when a new open flag is created.
 */
export async function enqueueRecovery(
  input: EnqueueRecoveryInput
): Promise<ActionResult<EnqueueRecoveryResult>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const topicModuleId =
    typeof input?.topicModuleId === "string" ? input.topicModuleId.trim() : "";
  if (!topicModuleId) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Topic module ID is required.",
      },
    };
  }

  let sourceMockAttemptId: string | null = null;
  if (
    input?.sourceMockAttemptId !== undefined &&
    input?.sourceMockAttemptId !== null
  ) {
    if (typeof input.sourceMockAttemptId !== "string") {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid source mock attempt ID.",
        },
      };
    }
    const trimmedAttemptId = input.sourceMockAttemptId.trim();
    if (!trimmedAttemptId || !UUID_PATTERN.test(trimmedAttemptId)) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid source mock attempt ID.",
        },
      };
    }
    sourceMockAttemptId = trimmedAttemptId;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("enqueue_weak_topic_recovery", {
      p_topic_module_id: topicModuleId,
      p_source_mock_attempt_id: sourceMockAttemptId,
    });

    if (error || !data) {
      if (error?.code === "42501") {
        return {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: AUTH_MESSAGES.sessionEnded,
          },
        };
      }
      if (error?.code === "22023") {
        const lower = (error.message ?? "").toLowerCase();
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: lower.includes("topic module")
              ? "Topic module not found."
              : lower.includes("active roadmap")
                ? "Active roadmap not found."
                : "Unable to queue recovery topic.",
          },
        };
      }

      console.error("enqueue_weak_topic_recovery rpc failed:", error);
      return serviceUnavailable();
    }

    const payload = data as EnqueueWeakTopicRecoveryRpcPayload;
    if (!payload.flag || !payload.roadmap_item) {
      console.error(
        "enqueue_weak_topic_recovery returned unexpected payload:",
        data
      );
      return serviceUnavailable();
    }

    const deduplicated = payload.deduplicated === true;

    if (!deduplicated) {
      try {
        const telemetryResult = await logTelemetryEvent("weak_topic_flagged", {
          topic_module_id: payload.flag.topic_module_id,
          ...(payload.flag.source_mock_attempt_id
            ? { source_mock_attempt_id: payload.flag.source_mock_attempt_id }
            : {}),
        });
        if (!telemetryResult.ok) {
          console.error(
            "enqueueRecovery weak_topic_flagged telemetry failed:",
            telemetryResult.error
          );
        }
      } catch (telemetryError) {
        console.error(
          "enqueueRecovery weak_topic_flagged telemetry threw:",
          telemetryError
        );
      }
    }

    return {
      ok: true,
      data: {
        flag: payload.flag,
        roadmapItem: {
          ...payload.roadmap_item,
          position: Number(payload.roadmap_item.position),
        },
        deduplicated,
      },
    };
  } catch (error) {
    console.error("enqueueRecovery threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Lists the authenticated student's open (`resolved_at IS NULL`) weak-topic flags.
 */
export async function listMyOpenWeakTopicFlags(): Promise<
  ActionResult<WeakTopicFlagRecord[]>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("weak_topic_flags")
      .select(WEAK_TOPIC_FLAG_SELECT_COLUMNS)
      .eq("student_id", authResult.data.student.id)
      .is("resolved_at", null)
      .order("flagged_at", { ascending: false })
      .order("id", { ascending: true });

    if (error || !Array.isArray(data)) {
      console.error("listMyOpenWeakTopicFlags failed:", error);
      return serviceUnavailable();
    }

    return {
      ok: true,
      data: data as WeakTopicFlagRecord[],
    };
  } catch (error) {
    console.error("listMyOpenWeakTopicFlags threw:", error);
    return serviceUnavailable();
  }
}

/**
 * Reads a `WeakTopicFlag` by ID after authenticating and enforcing explicit
 * resource ownership (`assertStudentOwnership`, `AD-7`, `INV-3`).
 */
export async function getWeakTopicFlagById(
  flagId: string
): Promise<ActionResult<WeakTopicFlagRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId = typeof flagId === "string" ? flagId.trim() : "";
  if (!UUID_PATTERN.test(targetId)) {
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: "",
      resourceType: "weak_topic_flag",
      resourceId: targetId || "(empty)",
    });
    if (!ownership.ok) {
      return ownership;
    }
    return serviceUnavailable();
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("weak_topic_flags")
      .select(WEAK_TOPIC_FLAG_SELECT_COLUMNS)
      .eq("id", targetId)
      .maybeSingle();

    if (error) {
      console.error("getWeakTopicFlagById select failed:", error);
      return serviceUnavailable();
    }

    const row = (data as WeakTopicFlagRecord | null) ?? null;
    const ownership = await assertStudentOwnership({
      actorStudentId: authResult.data.student.id,
      ownerStudentId: row?.student_id ?? "",
      resourceType: "weak_topic_flag",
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
    console.error("getWeakTopicFlagById threw:", error);
    return serviceUnavailable();
  }
}
