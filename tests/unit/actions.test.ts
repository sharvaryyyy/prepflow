import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockHeadersGet,
  mockRedirect,
  mockRevalidatePath,
  mockDeleteStudentAccount,
  mockSaveTargetGoal,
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
  const saveTargetGoal = vi.fn();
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
    mockSaveTargetGoal: saveTargetGoal,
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
  saveTargetGoal: mockSaveTargetGoal,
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
});

describe("onboarding server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeadersGet.mockReturnValue(null);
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
    expect(mockRevalidatePath).not.toHaveBeenCalled();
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
});
