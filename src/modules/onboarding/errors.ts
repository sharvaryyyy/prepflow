import type { ActionError } from "./types";

type AuthLikeError = {
  code?: string;
  message?: string;
  status?: number;
  name?: string;
};

export const AUTH_MESSAGES = {
  invalidCredentials:
    "That email and password don't match. Check them and try again.",
  emailUnconfirmedFallback:
    "Confirm your email first. Check your inbox for the confirmation link.",
  emailUnconfirmedWithEmail: (email: string) =>
    `Confirm your email first. We sent a link to ${email}.`,
  rateLimited: "Too many tries. Wait a minute and try again.",
  serviceUnavailable: "Something went wrong on our side. Try again.",
  googleFailed: "Google sign-in didn't finish. Try again or use email.",
  linkExpired: "That link has expired. Log in to get a new one.",
  sessionEnded: "Your session ended. Log in again to continue.",
  weakPasswordDefault: "At least 6 characters.",
  forbidden: "We couldn't find that page.",
} as const;

export function isServiceUnavailableAuthError(
  error: AuthLikeError | null | undefined
): boolean {
  if (!error) return true;
  const status = error.status;
  const message = (error.message ?? "").toLowerCase();

  return (
    (typeof status === "number" && (status >= 500 || status === 0)) ||
    error.name === "AuthRetryableFetchError" ||
    message.includes("fetch failed") ||
    message.includes("network")
  );
}

export function isAlreadyRegisteredAuthError(
  error: AuthLikeError | null | undefined
): boolean {
  if (!error) return false;
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  return (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered") ||
    message.includes("already exists")
  );
}

export function mapAuthError(
  error: AuthLikeError | null | undefined,
  context: { email?: string; mode: "login" | "signup" | "resend" }
): ActionError {
  if (!error) {
    return {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    };
  }

  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  const status = error.status;

  if (
    status === 429 ||
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit") ||
    message.includes("too many")
  ) {
    return {
      code: "RATE_LIMITED",
      message: AUTH_MESSAGES.rateLimited,
    };
  }

  if (
    code === "email_not_confirmed" ||
    message.includes("email not confirmed")
  ) {
    const email = context.email?.trim();
    return {
      code: "EMAIL_NOT_CONFIRMED",
      message: email
        ? AUTH_MESSAGES.emailUnconfirmedWithEmail(email)
        : AUTH_MESSAGES.emailUnconfirmedFallback,
    };
  }

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials")
  ) {
    return {
      code: "INVALID_CREDENTIALS",
      message: AUTH_MESSAGES.invalidCredentials,
    };
  }

  if (isServiceUnavailableAuthError(error)) {
    return {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    };
  }

  if (
    context.mode === "signup" &&
    (code === "weak_password" || message.includes("password should be"))
  ) {
    const rawMessage = error.message?.trim();
    const resolvedMessage =
      rawMessage && !message.startsWith("password should be at least 6 characters")
        ? rawMessage
        : AUTH_MESSAGES.weakPasswordDefault;
    return {
      code: "WEAK_PASSWORD",
      message: resolvedMessage,
      fieldErrors: {
        password: resolvedMessage,
      },
    };
  }

  if (context.mode === "resend") {
    return {
      code: "RESEND_REJECTED",
      message: AUTH_MESSAGES.serviceUnavailable,
    };
  }

  if (context.mode === "login") {
    return {
      code: "INVALID_CREDENTIALS",
      message: AUTH_MESSAGES.invalidCredentials,
    };
  }

  return {
    code: "SERVICE_UNAVAILABLE",
    message: AUTH_MESSAGES.serviceUnavailable,
  };
}
