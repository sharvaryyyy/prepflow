import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockHeadersGet,
  mockRedirect,
  mockRevalidatePath,
  mockDeleteStudentAccount,
  mockGetActiveTargetGoal,
  mockSaveTargetGoal,
  mockRequireStudent,
  mockSubmitDiagnosticWithReadiness,
  mockSkipDiagnostic,
  mockLogTelemetryEvent,
  mockGenerateOrSyncMyRoadmap,
  mockSignInWithPassword,
  mockSignUp,
  mockResend,
  mockSignOut,
  mockRpc,
  mockSelectMaybeSingle,
} = vi.hoisted(() => {
  const headersGet = vi.fn();
  const redirect = vi.fn((url: string) => {
    const error = new Error(`NEXT_REDIRECT:${url}`) as Error & {
      digest: string;
    };
    error.digest = `NEXT_REDIRECT;replace;${url};307;`;
    throw error;
  });
  const revalidatePath = vi.fn();
  const deleteStudentAccount = vi.fn();
  const getActiveTargetGoal = vi.fn();
  const saveTargetGoal = vi.fn();
  const requireStudent = vi.fn();
  const submitDiagnosticWithReadiness = vi.fn();
  const skipDiagnostic = vi.fn();
  const logTelemetryEvent = vi.fn();
  const generateOrSyncMyRoadmap = vi.fn();
  const signInWithPassword = vi.fn();
  const signUp = vi.fn();
  const resend = vi.fn();
  const signOut = vi.fn().mockResolvedValue({ error: null });
  const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
  const selectMaybeSingle = vi
    .fn()
    .mockResolvedValue({ data: { id: "u1" }, error: null });

  return {
    mockHeadersGet: headersGet,
    mockRedirect: redirect,
    mockRevalidatePath: revalidatePath,
    mockDeleteStudentAccount: deleteStudentAccount,
    mockGetActiveTargetGoal: getActiveTargetGoal,
    mockSaveTargetGoal: saveTargetGoal,
    mockRequireStudent: requireStudent,
    mockSubmitDiagnosticWithReadiness: submitDiagnosticWithReadiness,
    mockSkipDiagnostic: skipDiagnostic,
    mockLogTelemetryEvent: logTelemetryEvent,
    mockGenerateOrSyncMyRoadmap: generateOrSyncMyRoadmap,
    mockSignInWithPassword: signInWithPassword,
    mockSignUp: signUp,
    mockResend: resend,
    mockSignOut: signOut,
    mockRpc: rpc,
    mockSelectMaybeSingle: selectMaybeSingle,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: mockHeadersGet,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/modules/onboarding/account-deletion", () => ({
  deleteStudentAccount: mockDeleteStudentAccount,
}));

vi.mock("@/modules/onboarding/goal", () => ({
  getActiveTargetGoal: mockGetActiveTargetGoal,
  saveTargetGoal: mockSaveTargetGoal,
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudent: mockRequireStudent,
}));

vi.mock("@/modules/onboarding/skill-profile", () => ({
  skipDiagnostic: mockSkipDiagnostic,
}));

vi.mock("@/modules/onboarding/telemetry", () => ({
  logTelemetryEvent: mockLogTelemetryEvent,
}));

vi.mock("@/modules/practice", () => ({
  submitDiagnosticWithReadiness: mockSubmitDiagnosticWithReadiness,
}));

vi.mock("@/modules/roadmap", () => ({
  generateOrSyncMyRoadmap: mockGenerateOrSyncMyRoadmap,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      resend: mockResend,
      signOut: mockSignOut,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockSelectMaybeSingle,
        }),
      }),
    }),
    rpc: mockRpc,
  }),
}));

import {
  deleteAccountAction,
  getRequestOrigin,
  loginWithEmailAction,
  resendConfirmationAction,
  saveTargetGoalAction,
  signOutAction,
  signupWithEmailAction,
  skipDiagnosticAction,
  startDiagnosticAction,
  submitDiagnosticAction,
} from "@/modules/onboarding/actions";

describe("getRequestOrigin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("ignores origin 'null' and parses first comma-separated forwarded host and proto", async () => {
    mockHeadersGet.mockImplementation((name: string) => {
      if (name === "origin") return "null";
      if (name === "x-forwarded-host") return "app.prepflow.in, proxy.internal";
      if (name === "x-forwarded-proto") return "https, http";
      return null;
    });

    await expect(getRequestOrigin()).resolves.toBe("https://app.prepflow.in");
  });

  test("rejects invalid host headers cleanly", async () => {
    mockHeadersGet.mockImplementation((name: string) => {
      if (name === "origin") return "null";
      if (name === "x-forwarded-host") return "bad host with spaces";
      return null;
    });

    await expect(getRequestOrigin()).resolves.toBeUndefined();
  });

  test("falls back to host when x-forwarded-host is empty and ignores spoofed cross-origin Origin", async () => {
    mockHeadersGet.mockImplementation((name: string) => {
      if (name === "origin") return "https://evil.example";
      if (name === "x-forwarded-host") return "";
      if (name === "host") return "app.prepflow.in";
      return null;
    });

    await expect(getRequestOrigin()).resolves.toBe("https://app.prepflow.in");
  });
});

describe("onboarding server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeadersGet.mockReturnValue(null);
    mockGenerateOrSyncMyRoadmap.mockResolvedValue({
      ok: true,
      data: { roadmap: { id: "rm-1" }, items: [] },
    });
  });

  test("loginWithEmailAction validates inputs, handles unconfirmed session, and sanitizes next", async () => {
    const invalid = await loginWithEmailAction({
      email: "bad",
      password: "",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("VALIDATION_ERROR");
      expect(invalid.error.fieldErrors?.email).toBeDefined();
      expect(invalid.error.fieldErrors?.password).toBeDefined();
    }

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: null } },
      error: null,
    });
    const unconfirmed = await loginWithEmailAction({
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(unconfirmed.ok).toBe(false);
    if (!unconfirmed.ok) {
      expect(unconfirmed.error.code).toBe("EMAIL_NOT_CONFIRMED");
    }
    expect(mockSignOut).toHaveBeenCalled();

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
      error: null,
    });
    const ok = await loginWithEmailAction({
      email: "aarav@college.edu",
      password: "password123",
      next: "https://evil.com",
    });
    expect(ok).toEqual({ ok: true, data: { redirectTo: "/workspace" } });
  });

  test("signupWithEmailAction obfuscates duplicate emails and preserves sanitized next", async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: null },
      error: { code: "user_already_exists", message: "User already registered", status: 422 },
    });

    const dup = await signupWithEmailAction({
      firstName: "Aarav",
      email: "aarav@college.edu",
      password: "password123",
      next: "/practice/two-sum",
    });
    expect(dup).toEqual({
      ok: true,
      data: {
        email: "aarav@college.edu",
        redirectTo: "/check-email?email=aarav%40college.edu&next=%2Fpractice%2Ftwo-sum",
      },
    });
  });

  test("resendConfirmationAction masks non-rate-limit 4xx errors and surfaces rate limit", async () => {
    mockResend.mockResolvedValueOnce({
      error: { code: "validation_failed", message: "Already confirmed", status: 400 },
    });
    const masked = await resendConfirmationAction({ email: "aarav@college.edu" });
    expect(masked).toEqual({ ok: true, data: { email: "aarav@college.edu" } });

    mockResend.mockResolvedValueOnce({
      error: { code: "over_email_send_rate_limit", status: 429 },
    });
    const limited = await resendConfirmationAction({ email: "aarav@college.edu" });
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.error.code).toBe("RATE_LIMITED");
    }
  });

  test("signOutAction signs out and redirects to /login?signedOut=1", async () => {
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/login?signedOut=1");
    expect(mockSignOut).toHaveBeenCalled();
  });

  test("signOutAction falls back to local signOut and service_unavailable redirect when signOut returns error", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockSignOut
      .mockResolvedValueOnce({ error: { message: "auth unavailable" } })
      .mockResolvedValueOnce({ error: null });

    await expect(signOutAction()).rejects.toThrow(
      "NEXT_REDIRECT:/login?error=service_unavailable"
    );
    expect(mockSignOut).toHaveBeenNthCalledWith(1);
    expect(mockSignOut).toHaveBeenNthCalledWith(2, { scope: "local" });
    errorSpy.mockRestore();
  });

  test("loginWithEmailAction self-heals missing student via ensure_student and handles DB/null-user errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
      error: null,
    });
    mockSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockRpc.mockResolvedValueOnce({ data: null, error: null });

    const healed = await loginWithEmailAction({
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(healed).toEqual({ ok: true, data: { redirectTo: "/workspace" } });
    expect(mockRpc).toHaveBeenCalledWith("ensure_student");

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: null,
    });
    const nullUser = await loginWithEmailAction({
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(nullUser.ok).toBe(false);
    if (!nullUser.ok) {
      expect(nullUser.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
      error: null,
    });
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: "select err" },
    });
    const selectFailed = await loginWithEmailAction({
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(selectFailed.ok).toBe(false);
    if (!selectFailed.ok) {
      expect(selectFailed.error.code).toBe("SERVICE_UNAVAILABLE");
    }

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
      error: null,
    });
    mockSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: "ensure err" },
    });
    const ensureFailed = await loginWithEmailAction({
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(ensureFailed.ok).toBe(false);
    if (!ensureFailed.ok) {
      expect(ensureFailed.error.code).toBe("SERVICE_UNAVAILABLE");
    }
    errorSpy.mockRestore();
  });

  test("signupWithEmailAction and resendConfirmationAction forward trusted emailRedirectTo origin", async () => {
    mockHeadersGet.mockImplementation((name: string) => {
      if (name === "x-forwarded-host") return "app.prepflow.in";
      if (name === "x-forwarded-proto") return "https";
      return null;
    });
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u1", identities: [{}] }, session: null },
      error: null,
    });
    const signedUp = await signupWithEmailAction({
      firstName: "Aarav",
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(signedUp).toEqual({
      ok: true,
      data: {
        email: "aarav@college.edu",
        redirectTo: "/check-email?email=aarav%40college.edu",
      },
    });
    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          data: { first_name: "Aarav" },
          emailRedirectTo: "https://app.prepflow.in/auth/confirm",
        }),
      })
    );

    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u1", identities: [] }, session: null },
      error: null,
    });
    const duplicateEmptyIdentities = await signupWithEmailAction({
      firstName: "Aarav",
      email: "aarav@college.edu",
      password: "password123",
      next: "/settings",
    });
    expect(duplicateEmptyIdentities).toEqual({
      ok: true,
      data: {
        email: "aarav@college.edu",
        redirectTo: "/check-email?email=aarav%40college.edu&next=%2Fsettings",
      },
    });

    mockResend.mockResolvedValueOnce({ error: null });
    await resendConfirmationAction({ email: "aarav@college.edu" });
    expect(mockResend).toHaveBeenCalledWith(
      expect.objectContaining({
        options: { emailRedirectTo: "https://app.prepflow.in/auth/confirm" },
      })
    );
  });

  test("signupWithEmailAction validates inputs cleanly and surfaces weak_password and RATE_LIMITED", async () => {
    const invalid = await signupWithEmailAction({
      firstName: "   ",
      email: "bad-email",
      password: "short",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("VALIDATION_ERROR");
      expect(invalid.error.fieldErrors?.firstName).toBeDefined();
      expect(invalid.error.fieldErrors?.email).toBeDefined();
      expect(invalid.error.fieldErrors?.password).toBeDefined();
    }

    const malformed = await signupWithEmailAction(
      { firstName: null, email: 123, password: null } as unknown as {
        firstName: string;
        email: string;
        password: string;
      }
    );
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.error.code).toBe("VALIDATION_ERROR");
    }

    mockSignUp.mockResolvedValueOnce({
      data: { user: null },
      error: {
        code: "weak_password",
        message: "Password must include at least one uppercase letter.",
        status: 422,
      },
    });
    const weak = await signupWithEmailAction({
      firstName: "Aarav",
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(weak.ok).toBe(false);
    if (!weak.ok) {
      expect(weak.error.code).toBe("WEAK_PASSWORD");
      expect(weak.error.fieldErrors?.password).toBe(
        "Password must include at least one uppercase letter."
      );
    }

    mockSignUp.mockResolvedValueOnce({
      data: { user: null },
      error: {
        code: "over_email_send_rate_limit",
        message: "Too many requests",
        status: 429,
      },
    });
    const limited = await signupWithEmailAction({
      firstName: "Aarav",
      email: "aarav@college.edu",
      password: "password123",
    });
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.error.code).toBe("RATE_LIMITED");
    }
  });

  test("saveTargetGoalAction delegates to saveTargetGoal and revalidates /workspace on success", async () => {
    const savedGoal = {
      id: "goal-1",
      student_id: "u1",
      role_track: "swe_tech",
      target_tier: "product_startups",
      target_companies: "Razorpay",
      target_date: "2027-03-01",
      status: "active",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };
    mockSaveTargetGoal.mockResolvedValueOnce({ ok: true, data: savedGoal });

    const okResult = await saveTargetGoalAction({
      roleTrack: "swe_tech",
      targetTier: "product_startups",
      targetCompanies: "Razorpay",
      targetDate: "2027-03-01",
      timezone: "Asia/Kolkata",
    });

    expect(okResult).toEqual({ ok: true, data: savedGoal });
    expect(mockGenerateOrSyncMyRoadmap).toHaveBeenCalledTimes(1);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/workspace");

    mockRevalidatePath.mockClear();
    mockSaveTargetGoal.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fieldErrors: { targetDate: "Choose a date after today." },
      },
    });

    const errResult = await saveTargetGoalAction({
      targetTier: "product_startups",
      targetDate: "2020-01-01",
    });
    expect(errResult.ok).toBe(false);
    expect(mockGenerateOrSyncMyRoadmap).toHaveBeenCalledTimes(1);
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  test("saveTargetGoalAction, submitDiagnosticAction, and skipDiagnosticAction still succeed if best-effort roadmap sync fails or throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const savedGoal = {
      id: "goal-1",
      student_id: "u1",
      role_track: "swe_tech",
      target_tier: "faang_big_tech",
      target_companies: "",
      target_date: "2027-03-01",
      status: "active",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };

    mockSaveTargetGoal.mockResolvedValueOnce({ ok: true, data: savedGoal });
    mockGenerateOrSyncMyRoadmap.mockResolvedValueOnce({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "db busy" },
    });
    const goalRes = await saveTargetGoalAction({
      targetTier: "faang_big_tech",
      targetDate: "2027-03-01",
    });
    expect(goalRes).toEqual({ ok: true, data: savedGoal });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/workspace");

    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: { user: { id: "u1" }, student: { id: "u1" } },
    });
    mockGetActiveTargetGoal.mockResolvedValue({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    const diagPayload = {
      alreadyCommitted: false,
      idempotencyKey: "k-sync-fail",
      attempts: [],
      feedback: [],
      totalCount: 9,
      correctCount: 5,
      readiness: {
        id: "rs-1",
        student_id: "u1",
        score: 26.32,
        state: "current" as const,
        scored_attempts_count: 9,
        topic_modules_count: 19,
        topic_breakdown: {},
        computed_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
        updated_at: "2026-12-20T00:00:00Z",
      },
    };
    mockSubmitDiagnosticWithReadiness.mockResolvedValueOnce({
      ok: true,
      data: diagPayload,
    });
    mockLogTelemetryEvent.mockResolvedValueOnce({ ok: true, data: undefined });
    mockGenerateOrSyncMyRoadmap.mockRejectedValueOnce(new Error("rpc timeout"));
    const diagRes = await submitDiagnosticAction({
      answers: [{ practiceItemId: "i1", selectedOptionId: "b" }],
      idempotencyKey: "k-sync-fail",
    });
    expect(diagRes).toEqual({ ok: true, data: diagPayload });

    const skipPayload = {
      skillProfile: [],
      readiness: {
        id: "rs-1",
        student_id: "u1",
        score: null,
        state: "uncalibrated" as const,
        scored_attempts_count: 0,
        topic_modules_count: 19,
        topic_breakdown: {},
        computed_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
        updated_at: "2026-12-20T00:00:00Z",
      },
    };
    mockSkipDiagnostic.mockResolvedValueOnce({ ok: true, data: skipPayload });
    mockLogTelemetryEvent.mockResolvedValueOnce({ ok: true, data: undefined });
    mockGenerateOrSyncMyRoadmap.mockResolvedValueOnce({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "rpc error" },
    });
    const skipRes = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(skipRes).toEqual({ ok: true, data: skipPayload });
    expect(errorSpy).toHaveBeenCalledTimes(3);
    errorSpy.mockRestore();
  });

  test("saveTargetGoalAction ignores missing static store error but catches unexpected errors", async () => {
    const savedGoal = {
      id: "goal-1",
      student_id: "u1",
      role_track: "swe_tech",
      target_tier: "product_startups",
      target_companies: "",
      target_date: "2027-03-01",
      status: "active",
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };

    mockSaveTargetGoal.mockResolvedValueOnce({ ok: true, data: savedGoal });
    mockRevalidatePath.mockImplementationOnce(() => {
      throw new Error("Invariant: static generation store missing");
    });

    const okDespiteMissingStore = await saveTargetGoalAction({
      targetTier: "product_startups",
      targetDate: "2027-03-01",
    });
    expect(okDespiteMissingStore).toEqual({ ok: true, data: savedGoal });

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockSaveTargetGoal.mockRejectedValueOnce(new Error("unexpected throw"));

    const thrownFallback = await saveTargetGoalAction({
      targetTier: "product_startups",
      targetDate: "2027-03-01",
    });
    expect(thrownFallback).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    mockSaveTargetGoal.mockResolvedValueOnce({ ok: true, data: savedGoal });
    mockRevalidatePath.mockImplementationOnce(() => {
      throw new Error("unexpected revalidate failure");
    });

    const revalidateFallback = await saveTargetGoalAction({
      targetTier: "product_startups",
      targetDate: "2027-03-01",
    });
    expect(revalidateFallback).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    errorSpy.mockRestore();
  });

  test("deleteAccountAction preserves session on failure and signs out + redirects on success", async () => {
    mockDeleteStudentAccount.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    const failed = await deleteAccountAction();
    expect(failed).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockDeleteStudentAccount.mockRejectedValueOnce(new Error("boom"));

    const thrown = await deleteAccountAction();
    expect(thrown).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
    errorSpy.mockRestore();

    mockDeleteStudentAccount.mockResolvedValueOnce({ ok: true, data: undefined });
    mockSignOut.mockResolvedValueOnce({ error: null });

    await expect(deleteAccountAction()).rejects.toThrow(
      "NEXT_REDIRECT:/login?deleted=1"
    );
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mockRedirect).toHaveBeenCalledWith("/login?deleted=1");

    // Throwing local signOut still redirects cleanly after account deletion succeeds.
    const signOutErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockDeleteStudentAccount.mockResolvedValueOnce({ ok: true, data: undefined });
    mockSignOut.mockRejectedValueOnce(new Error("cookie store unavailable"));

    await expect(deleteAccountAction()).rejects.toThrow(
      "NEXT_REDIRECT:/login?deleted=1"
    );
    expect(mockRedirect).toHaveBeenCalledTimes(2);
    signOutErrorSpy.mockRestore();
  });

  test("startDiagnosticAction requires student and active TargetGoal before emitting diagnostic_started", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    const unauth = await startDiagnosticAction();
    expect(unauth.ok).toBe(false);
    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();

    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: { user: { id: "u1" }, student: { id: "u1" } },
    });
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    const noGoal = await startDiagnosticAction();
    expect(noGoal).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before starting the diagnostic.",
      },
    });
    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();

    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: { user: { id: "u1" }, student: { id: "u1" } },
    });
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    mockLogTelemetryEvent.mockResolvedValueOnce({ ok: true, data: undefined });
    const started = await startDiagnosticAction();
    expect(started).toEqual({ ok: true, data: undefined });
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("diagnostic_started");
  });

  test("submitDiagnosticAction enforces active TargetGoal, commits atomically via submitDiagnosticWithReadiness, emits telemetry, and revalidates", async () => {
    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: { user: { id: "u1" }, student: { id: "u1" } },
    });
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    const noGoal = await submitDiagnosticAction({
      answers: [{ practiceItemId: "i1", selectedOptionId: "b" }],
      idempotencyKey: "diag-key-0",
    });
    expect(noGoal).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before starting the diagnostic.",
      },
    });
    expect(mockSubmitDiagnosticWithReadiness).not.toHaveBeenCalled();

    const readinessScore = {
      id: "rs-1",
      student_id: "u1",
      score: 31.58,
      state: "current" as const,
      scored_attempts_count: 9,
      topic_modules_count: 19,
      topic_breakdown: {},
      computed_at: "2026-12-20T00:00:00Z",
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };
    const submissionPayload = {
      alreadyCommitted: false,
      idempotencyKey: "diag-key-1",
      attempts: [],
      feedback: [],
      totalCount: 9,
      correctCount: 6,
      readiness: readinessScore,
    };

    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    mockSubmitDiagnosticWithReadiness.mockResolvedValueOnce({
      ok: true,
      data: submissionPayload,
    });
    mockLogTelemetryEvent.mockResolvedValueOnce({ ok: true, data: undefined });

    const res = await submitDiagnosticAction({
      answers: [{ practiceItemId: "i1", selectedOptionId: "b" }],
      idempotencyKey: "diag-key-1",
    });

    expect(res).toEqual({
      ok: true,
      data: submissionPayload,
    });
    expect(mockSubmitDiagnosticWithReadiness).toHaveBeenCalledWith({
      answers: [{ practiceItemId: "i1", selectedOptionId: "b" }],
      idempotencyKey: "diag-key-1",
    });
    expect(mockGenerateOrSyncMyRoadmap).toHaveBeenCalledTimes(1);
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("diagnostic_completed", {
      total_count: 9,
      correct_count: 6,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/workspace");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/diagnostic");
  });

  test("submitDiagnosticAction stops before telemetry or revalidation on submission failure", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: { user: { id: "u1" }, student: { id: "u1" } },
    });
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    mockSubmitDiagnosticWithReadiness.mockResolvedValueOnce({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Answer all 9 questions." },
    });
    const badInput = await submitDiagnosticAction({
      answers: [],
      idempotencyKey: "k1",
    });
    expect(badInput.ok).toBe(false);
    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  test("skipDiagnosticAction enforces active TargetGoal, handles DIAGNOSTIC_ALREADY_COMPLETED, emits diagnostic_skipped, and revalidates", async () => {
    mockRequireStudent.mockResolvedValue({
      ok: true,
      data: { user: { id: "u1" }, student: { id: "u1" } },
    });

    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });
    const noGoal = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(noGoal).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Set your target role and date before starting the diagnostic.",
      },
    });
    expect(mockSkipDiagnostic).not.toHaveBeenCalled();

    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    mockSkipDiagnostic.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "DIAGNOSTIC_ALREADY_COMPLETED",
        message: "You already completed the baseline diagnostic.",
      },
    });
    const completedReject = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(completedReject.ok).toBe(false);
    if (!completedReject.ok) {
      expect(completedReject.error.code).toBe("DIAGNOSTIC_ALREADY_COMPLETED");
    }
    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();

    const skipPayload = {
      skillProfile: [],
      readiness: {
        id: "rs-1",
        student_id: "u1",
        score: null,
        state: "uncalibrated" as const,
        scored_attempts_count: 0,
        topic_modules_count: 19,
        topic_breakdown: {},
        computed_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
        updated_at: "2026-12-20T00:00:00Z",
      },
    };
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    mockSkipDiagnostic.mockResolvedValueOnce({
      ok: true,
      data: skipPayload,
    });
    mockLogTelemetryEvent.mockResolvedValueOnce({ ok: true, data: undefined });

    const res = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });

    expect(res).toEqual({ ok: true, data: skipPayload });
    expect(mockGenerateOrSyncMyRoadmap).toHaveBeenCalledTimes(1);
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("diagnostic_skipped", {
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/workspace");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/diagnostic");
  });
});
