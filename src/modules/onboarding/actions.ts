"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { resolveOriginFromHeaders } from "@/lib/supabase/request-origin";
import { createClient } from "@/lib/supabase/server";
import {
  submitDiagnosticWithReadiness,
  type DiagnosticSubmissionResult,
} from "@/modules/practice";
import type { ReadinessScoreRecord } from "@/modules/readiness";
import { generateOrSyncMyRoadmap } from "@/modules/roadmap";
import { deleteStudentAccount } from "./account-deletion";
import {
  AUTH_MESSAGES,
  isAlreadyRegisteredAuthError,
  mapAuthError,
} from "./errors";
import { getActiveTargetGoal, saveTargetGoal } from "./goal";
import { requireStudent } from "./require-student";
import { skipDiagnostic } from "./skill-profile";
import { logTelemetryEvent } from "./telemetry";
import type {
  ActionResult,
  SaveTargetGoalInput,
  SkillProfileEntryRecord,
  SkipDiagnosticInput,
  SubmitDiagnosticInput,
  TargetGoalRecord,
} from "./types";
import {
  getSafeNextPath,
  validateEmail,
  validateFirstName,
  validatePassword,
} from "./validation";

export async function getRequestOrigin(): Promise<string | undefined> {
  const headerStore = await headers();
  return resolveOriginFromHeaders(headerStore);
}

export async function loginWithEmailAction(input: {
  email: string;
  password: string;
  next?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  const safeInput =
    input && typeof input === "object" ? input : ({} as Record<string, unknown>);
  const email =
    typeof safeInput.email === "string" ? safeInput.email.trim() : "";
  const password =
    typeof safeInput.password === "string" ? safeInput.password : "";
  const next = typeof safeInput.next === "string" ? safeInput.next : undefined;
  const fieldErrors: Record<string, string> = {};

  const emailError = validateEmail(email);
  if (emailError) fieldErrors.email = emailError;

  const passwordError = validatePassword(password, "login");
  if (passwordError) fieldErrors.password = passwordError;

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fieldErrors,
      },
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return {
        ok: false,
        error: mapAuthError(error, { email, mode: "login" }),
      };
    }

    if (!data.user) {
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut().catch(() => undefined);
      return {
        ok: false,
        error: {
          code: "EMAIL_NOT_CONFIRMED",
          message: AUTH_MESSAGES.emailUnconfirmedWithEmail(email),
        },
      };
    }

    // Ensure a Student row exists even if the signup trigger missed it.
    const { data: student, error: selectError } = await supabase
      .from("students")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();

    if (selectError) {
      console.error("students select failed in loginWithEmailAction:", selectError);
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    if (!student) {
      const { error: ensureError } = await supabase.rpc("ensure_student");
      if (ensureError) {
        console.error(
          "ensure_student failed in loginWithEmailAction:",
          ensureError
        );
        return {
          ok: false,
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: AUTH_MESSAGES.serviceUnavailable,
          },
        };
      }
    }

    return {
      ok: true,
      data: {
        redirectTo: getSafeNextPath(next, "/workspace"),
      },
    };
  } catch (error) {
    console.error("loginWithEmailAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}

export async function signupWithEmailAction(input: {
  firstName: string;
  email: string;
  password: string;
  next?: string;
}): Promise<ActionResult<{ email: string; redirectTo: string }>> {
  const safeInput =
    input && typeof input === "object" ? input : ({} as Record<string, unknown>);
  const firstName =
    typeof safeInput.firstName === "string" ? safeInput.firstName.trim() : "";
  const email =
    typeof safeInput.email === "string" ? safeInput.email.trim() : "";
  const password =
    typeof safeInput.password === "string" ? safeInput.password : "";
  const next = typeof safeInput.next === "string" ? safeInput.next : undefined;
  const fieldErrors: Record<string, string> = {};

  const firstNameError = validateFirstName(firstName);
  if (firstNameError) fieldErrors.firstName = firstNameError;

  const emailError = validateEmail(email);
  if (emailError) fieldErrors.email = emailError;

  const passwordError = validatePassword(password, "signup");
  if (passwordError) fieldErrors.password = passwordError;

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fieldErrors,
      },
    };
  }

  const checkEmailParams = new URLSearchParams({ email });
  const safeNext = next ? getSafeNextPath(next, "/workspace") : "";
  if (safeNext) {
    checkEmailParams.set("next", safeNext);
  }
  const checkEmailPath = `/check-email?${checkEmailParams.toString()}`;

  try {
    const supabase = await createClient();
    const origin = await getRequestOrigin();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
        },
        ...(origin ? { emailRedirectTo: `${origin}/auth/confirm` } : {}),
      },
    });

    if (error) {
      if (isAlreadyRegisteredAuthError(error)) {
        return {
          ok: true,
          data: {
            email,
            redirectTo: checkEmailPath,
          },
        };
      }

      return {
        ok: false,
        error: mapAuthError(error, { email, mode: "signup" }),
      };
    }

    // Supabase returns empty identities when email is already registered and confirmed.
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return {
        ok: true,
        data: {
          email,
          redirectTo: checkEmailPath,
        },
      };
    }

    if (data.session && data.user?.email_confirmed_at) {
      const { error: ensureError } = await supabase.rpc("ensure_student");
      if (ensureError) {
        console.error(
          "ensure_student failed in signupWithEmailAction:",
          ensureError
        );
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
          email,
          redirectTo: safeNext || "/workspace",
        },
      };
    }

    return {
      ok: true,
      data: {
        email,
        redirectTo: checkEmailPath,
      },
    };
  } catch (error) {
    console.error("signupWithEmailAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}

export async function resendConfirmationAction(input: {
  email: string;
}): Promise<ActionResult<{ email: string }>> {
  const safeInput =
    input && typeof input === "object" ? input : ({} as Record<string, unknown>);
  const email =
    typeof safeInput.email === "string" ? safeInput.email.trim() : "";
  const emailError = validateEmail(email);

  if (emailError) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: emailError,
        fieldErrors: { email: emailError },
      },
    };
  }

  try {
    const supabase = await createClient();
    const origin = await getRequestOrigin();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: origin ? { emailRedirectTo: `${origin}/auth/confirm` } : undefined,
    });

    if (error) {
      const mapped = mapAuthError(error, { email, mode: "resend" });
      if (
        mapped.code === "RATE_LIMITED" ||
        mapped.code === "SERVICE_UNAVAILABLE"
      ) {
        return { ok: false, error: mapped };
      }
      // Never disclose whether the email exists or is already confirmed.
      return { ok: true, data: { email } };
    }

    return { ok: true, data: { email } };
  } catch (error) {
    console.error("resendConfirmationAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}

export async function signOutAction(): Promise<void> {
  let signOutFailed = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      signOutFailed = true;
      console.error("signOutAction signOut failed:", error);
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    }
  } catch (error) {
    signOutFailed = true;
    console.error("signOutAction failed:", error);
  }

  redirect(
    signOutFailed ? "/login?error=service_unavailable" : "/login?signedOut=1"
  );
}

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

async function syncRoadmapBestEffort(actionName: string): Promise<void> {
  try {
    const roadmapRes = await generateOrSyncMyRoadmap();
    if (!roadmapRes.ok) {
      console.error(`${actionName} roadmap sync failed:`, roadmapRes.error);
    }
  } catch (roadmapError) {
    console.error(`${actionName} roadmap sync threw:`, roadmapError);
  }
}

export async function saveTargetGoalAction(
  input: SaveTargetGoalInput
): Promise<ActionResult<TargetGoalRecord>> {
  try {
    const result = await saveTargetGoal(input);
    if (result.ok) {
      await syncRoadmapBestEffort("saveTargetGoalAction");
      safeRevalidatePath("/workspace");
    }
    return result;
  } catch (error) {
    console.error("saveTargetGoalAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}

const ACTIVE_GOAL_REQUIRED_MESSAGE =
  "Set your target role and date before starting the diagnostic.";

async function ensureActiveTargetGoal(): Promise<ActionResult<void>> {
  const goalRes = await getActiveTargetGoal();
  if (!goalRes.ok) {
    return { ok: false, error: goalRes.error };
  }
  if (!goalRes.data) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: ACTIVE_GOAL_REQUIRED_MESSAGE,
      },
    };
  }
  return { ok: true, data: undefined };
}

export async function startDiagnosticAction(): Promise<ActionResult<void>> {
  try {
    const authResult = await requireStudent();
    if (!authResult.ok) {
      return { ok: false, error: authResult.error };
    }
    const goalCheck = await ensureActiveTargetGoal();
    if (!goalCheck.ok) {
      return goalCheck;
    }
    return await logTelemetryEvent("diagnostic_started");
  } catch (error) {
    console.error("startDiagnosticAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}

export async function submitDiagnosticAction(
  input: SubmitDiagnosticInput
): Promise<
  ActionResult<
    DiagnosticSubmissionResult & {
      readiness: ReadinessScoreRecord;
    }
  >
> {
  try {
    const authResult = await requireStudent();
    if (!authResult.ok) {
      return { ok: false, error: authResult.error };
    }

    const goalCheck = await ensureActiveTargetGoal();
    if (!goalCheck.ok) {
      return goalCheck;
    }

    const submissionRes = await submitDiagnosticWithReadiness(input);
    if (!submissionRes.ok) {
      return submissionRes;
    }

    try {
      const telemetryRes = await logTelemetryEvent("diagnostic_completed", {
        total_count: submissionRes.data.totalCount,
        correct_count: submissionRes.data.correctCount,
      });
      if (!telemetryRes.ok) {
        console.error(
          "submitDiagnosticAction diagnostic_completed telemetry failed:",
          telemetryRes.error
        );
      }
    } catch (telemetryError) {
      console.error(
        "submitDiagnosticAction diagnostic_completed telemetry threw:",
        telemetryError
      );
    }

    await syncRoadmapBestEffort("submitDiagnosticAction");

    safeRevalidatePath("/workspace");
    safeRevalidatePath("/diagnostic");

    return submissionRes;
  } catch (error) {
    console.error("submitDiagnosticAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Couldn't save. Check your connection and try again.",
      },
    };
  }
}

export async function skipDiagnosticAction(
  input: SkipDiagnosticInput
): Promise<
  ActionResult<{
    skillProfile: SkillProfileEntryRecord[];
    readiness: ReadinessScoreRecord;
  }>
> {
  try {
    const authResult = await requireStudent();
    if (!authResult.ok) {
      return { ok: false, error: authResult.error };
    }

    const goalCheck = await ensureActiveTargetGoal();
    if (!goalCheck.ok) {
      return goalCheck;
    }

    const skipRes = await skipDiagnostic(input);
    if (!skipRes.ok) {
      return skipRes;
    }

    try {
      const telemetryRes = await logTelemetryEvent("diagnostic_skipped", {
        dsa: input.dsa.trim(),
        core_cs: input.core_cs.trim(),
        aptitude: input.aptitude.trim(),
      });
      if (!telemetryRes.ok) {
        console.error(
          "skipDiagnosticAction diagnostic_skipped telemetry failed:",
          telemetryRes.error
        );
      }
    } catch (telemetryError) {
      console.error(
        "skipDiagnosticAction diagnostic_skipped telemetry threw:",
        telemetryError
      );
    }

    await syncRoadmapBestEffort("skipDiagnosticAction");

    safeRevalidatePath("/workspace");
    safeRevalidatePath("/diagnostic");

    return skipRes;
  } catch (error) {
    console.error("skipDiagnosticAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Couldn't save. Check your connection and try again.",
      },
    };
  }
}

export async function deleteAccountAction(): Promise<ActionResult<void>> {
  let result: ActionResult<void>;
  try {
    result = await deleteStudentAccount();
  } catch (error) {
    console.error("deleteAccountAction failed:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }

  if (!result.ok) {
    return result;
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch (error) {
    console.error("deleteAccountAction signOut failed:", error);
  }

  redirect("/login?deleted=1");
}
