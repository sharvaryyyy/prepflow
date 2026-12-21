"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import type { RoadmapItemRecord } from "./types";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeRevalidatePath(path: string): void {
  try {
    revalidatePath(path);
  } catch (revalidateError) {
    const isMissingStore =
      revalidateError instanceof Error &&
      revalidateError.message.includes("static generation store missing");
    if (!isMissingStore) {
      console.error(`revalidatePath(${path}) failed:`, revalidateError);
      throw revalidateError;
    }
  }
}

export async function toggleRoadmapMilestoneAction(input: {
  roadmapItemId: string;
  mastered: boolean;
}): Promise<ActionResult<RoadmapItemRecord>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const targetId =
    typeof input?.roadmapItemId === "string" ? input.roadmapItemId.trim() : "";
  if (!UUID_PATTERN.test(targetId) || typeof input?.mastered !== "boolean") {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid roadmap milestone request.",
      },
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_roadmap_item_mastery", {
      p_roadmap_item_id: targetId,
      p_mastered: input.mastered,
    });

    if (error) {
      if (error.code === "42501") {
        return {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: AUTH_MESSAGES.sessionEnded,
          },
        };
      }
      if (error.code === "22023") {
        const lower = (error.message ?? "").toLowerCase();
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: lower.includes("locked")
              ? "Locked roadmap item cannot be toggled."
              : lower.includes("not found")
                ? "Roadmap item not found."
                : "Unable to update roadmap milestone.",
          },
        };
      }

      console.error("set_roadmap_item_mastery rpc failed:", error);
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | RoadmapItemRecord
      | null
      | undefined;

    if (!row || !row.id) {
      console.error(
        "set_roadmap_item_mastery returned unexpected payload:",
        data
      );
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    safeRevalidatePath("/roadmap");
    safeRevalidatePath("/workspace");

    return {
      ok: true,
      data: {
        ...row,
        position: Number(row.position),
      },
    };
  } catch (error) {
    console.error("toggleRoadmapMilestoneAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}
