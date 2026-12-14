import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockHeadersGet,
  mockRedirect,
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
    mockSignInWithPassword: signInWithPassword,
    mockSignUp: signUp,
    mockResend: resend,
    mockSignOut: signOut,
    mockRpc: rpc,
    mockSelectMaybeSingle: selectMaybeSingle,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: mockHeadersGet,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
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
  getRequestOrigin,
  loginWithEmailAction,
  resendConfirmationAction,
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
});
