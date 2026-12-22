import "server-only";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hasAuthSessionCookie } from "@/lib/supabase/proxy";
import { createClient } from "@/lib/supabase/server";
import { AUTH_MESSAGES, isServiceUnavailableAuthError } from "./errors";
import type { ActionResult, StudentRecord } from "./types";
import { getSafeNextPath } from "./validation";

export type AuthenticatedStudent = {
  user: User;
  student: StudentRecord;
};

type RequireStudentResult = ActionResult<AuthenticatedStudent> & {
  unconfirmedEmail?: string;
};

const loadAuthenticatedStudent = cache(
  async (): Promise<RequireStudentResult> => {
    const supabase = await createClient();

    let user: User | null = null;
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) {
        if (
          isServiceUnavailableAuthError(error) ||
          error.status === 429 ||
          error.code === "over_request_rate_limit"
        ) {
          return {
            ok: false,
            error: {
              code: "SERVICE_UNAVAILABLE",
              message: AUTH_MESSAGES.serviceUnavailable,
            },
          };
        }
        return {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: AUTH_MESSAGES.sessionEnded,
          },
        };
      }
      if (!data.user) {
        return {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: AUTH_MESSAGES.sessionEnded,
          },
        };
      }
      user = data.user;
    } catch {
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    if (!user.email_confirmed_at) {
      return {
        ok: false,
        unconfirmedEmail: user.email ?? undefined,
        error: {
          code: "EMAIL_UNCONFIRMED",
          message: user.email
            ? AUTH_MESSAGES.emailUnconfirmedWithEmail(user.email)
            : AUTH_MESSAGES.emailUnconfirmedFallback,
        },
      };
    }

    const { data: existingStudent, error: selectError } = await supabase
      .from("students")
      .select(
        "id, display_name, status, timezone, timezone_captured_at, created_at, updated_at"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (selectError) {
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    if (existingStudent) {
      return {
        ok: true,
        data: {
          user,
          student: existingStudent as StudentRecord,
        },
      };
    }

    const { data: ensuredStudent, error: ensureError } = await supabase
      .rpc("ensure_student")
      .single();

    if (ensureError || !ensuredStudent) {
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    return {
      ok: true,
      data: {
        user,
        student: ensuredStudent as StudentRecord,
      },
    };
  }
);

export async function requireStudent(): Promise<
  ActionResult<AuthenticatedStudent>
> {
  const result = await loadAuthenticatedStudent();
  if (result.ok) {
    return result;
  }
  return { ok: false, error: result.error };
}

export async function requireStudentOrRedirect(
  nextPath = "/workspace"
): Promise<AuthenticatedStudent> {
  const safeNext = getSafeNextPath(nextPath, "/workspace");
  const result = await loadAuthenticatedStudent();

  if (!result.ok) {
    if (result.error.code === "EMAIL_UNCONFIRMED") {
      const params = new URLSearchParams({
        error: "unconfirmed",
        next: safeNext,
      });
      if (result.unconfirmedEmail) {
        params.set("email", result.unconfirmedEmail);
      }
      redirect(`/login?${params.toString()}`);
    }

    if (result.error.code === "UNAUTHORIZED") {
      const cookieStore = await cookies();
      const params = new URLSearchParams({ next: safeNext });
      if (hasAuthSessionCookie(cookieStore.getAll())) {
        params.set("reason", "session_ended");
      }
      redirect(`/login?${params.toString()}`);
    }

    throw new Error(result.error.message);
  }

  return result.data;
}
