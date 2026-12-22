import { describe, expect, test } from "vitest";
import {
  AUTH_MESSAGES,
  isAlreadyRegisteredAuthError,
  isServiceUnavailableAuthError,
  mapAuthError,
} from "@/modules/onboarding/errors";

describe("mapAuthError", () => {
  test("maps wrong credentials without exposing raw error codes", () => {
    const result = mapAuthError(
      { code: "invalid_credentials", message: "Invalid login credentials", status: 400 },
      { email: "aarav@college.edu", mode: "login" }
    );
    expect(result).toEqual({
      code: "INVALID_CREDENTIALS",
      message: AUTH_MESSAGES.invalidCredentials,
    });
    expect(result.message).not.toContain("invalid_credentials");
  });

  test("maps unconfirmed email login with calm copy", () => {
    const result = mapAuthError(
      { code: "email_not_confirmed", message: "Email not confirmed", status: 400 },
      { email: "aarav@college.edu", mode: "login" }
    );
    expect(result).toEqual({
      code: "EMAIL_NOT_CONFIRMED",
      message: "Confirm your email first. We sent a link to aarav@college.edu.",
    });
  });

  test("maps email rate limit errors", () => {
    const result = mapAuthError(
      { code: "over_email_send_rate_limit", message: "Email rate limit exceeded", status: 429 },
      { email: "aarav@college.edu", mode: "resend" }
    );
    expect(result).toEqual({
      code: "RATE_LIMITED",
      message: "Too many tries. Wait a minute and try again.",
    });
  });

  test("maps 5xx and network errors to service unavailable copy even when mentioning password", () => {
    const serverErr = mapAuthError(
      { message: "password policy backend timeout", status: 503 },
      { mode: "signup" }
    );
    expect(serverErr).toEqual({
      code: "SERVICE_UNAVAILABLE",
      message: "Something went wrong on our side. Try again.",
    });

    const networkErr = mapAuthError(
      { name: "AuthRetryableFetchError", message: "fetch failed", status: 0 },
      { mode: "signup" }
    );
    expect(networkErr).toEqual({
      code: "SERVICE_UNAVAILABLE",
      message: "Something went wrong on our side. Try again.",
    });
  });

  test("does not treat undefined status as status 0 service unavailable", () => {
    expect(
      isServiceUnavailableAuthError({
        code: "invalid_credentials",
        message: "bad login",
      })
    ).toBe(false);
    expect(
      mapAuthError(
        { code: "invalid_credentials", message: "bad login" },
        { mode: "login" }
      ).code
    ).toBe("INVALID_CREDENTIALS");
  });

  test("maps non-rate-limit 4xx errors in resend mode to RESEND_REJECTED", () => {
    const result = mapAuthError(
      { code: "validation_failed", message: "User already confirmed", status: 400 },
      { email: "aarav@college.edu", mode: "resend" }
    );
    expect(result.code).toBe("RESEND_REJECTED");
  });

  test("maps weak password errors on signup to fieldErrors", () => {
    const result = mapAuthError(
      { code: "weak_password", message: "Password should be at least 6 characters", status: 422 },
      { mode: "signup" }
    );
    expect(result).toEqual({
      code: "WEAK_PASSWORD",
      message: "At least 6 characters.",
      fieldErrors: { password: "At least 6 characters." },
    });

    const policyResult = mapAuthError(
      {
        code: "weak_password",
        message: "Password must contain at least one symbol and digit.",
        status: 422,
      },
      { mode: "signup" }
    );
    expect(policyResult).toEqual({
      code: "WEAK_PASSWORD",
      message: "Password must contain at least one symbol and digit.",
      fieldErrors: {
        password: "Password must contain at least one symbol and digit.",
      },
    });
  });

  test("detects already-registered signup errors", () => {
    expect(isAlreadyRegisteredAuthError({ code: "user_already_exists" })).toBe(true);
    expect(isAlreadyRegisteredAuthError({ code: "email_exists" })).toBe(true);
    expect(
      isAlreadyRegisteredAuthError({ message: "User already registered" })
    ).toBe(true);
    expect(isAlreadyRegisteredAuthError({ code: "weak_password" })).toBe(false);
  });
});
