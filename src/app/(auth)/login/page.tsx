import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthLayout } from "@/components/auth/auth-layout";
import { AUTH_MESSAGES } from "@/modules/onboarding/errors";
import {
  getFirstSearchParam,
  parseAuthSearchParams,
} from "@/modules/onboarding/validation";

export const metadata: Metadata = {
  title: "Log in",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const { nextPath, hasExplicitNext, emailParam } =
    parseAuthSearchParams(params);
  const reason = getFirstSearchParam(params, "reason");
  const errorParam = getFirstSearchParam(params, "error");
  const signedOut = getFirstSearchParam(params, "signedOut") === "1";
  const deleted = getFirstSearchParam(params, "deleted") === "1";

  let initialError: { code: string; message: string } | undefined;

  if (reason === "session_ended") {
    initialError = {
      code: "SESSION_ENDED",
      message: AUTH_MESSAGES.sessionEnded,
    };
  } else if (errorParam === "google_failed") {
    initialError = {
      code: "GOOGLE_FAILED",
      message: AUTH_MESSAGES.googleFailed,
    };
  } else if (errorParam === "link_expired") {
    initialError = {
      code: "LINK_EXPIRED",
      message: AUTH_MESSAGES.linkExpired,
    };
  } else if (errorParam === "service_unavailable") {
    initialError = {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    };
  } else if (errorParam === "unconfirmed") {
    initialError = {
      code: "EMAIL_NOT_CONFIRMED",
      message: emailParam
        ? AUTH_MESSAGES.emailUnconfirmedWithEmail(emailParam)
        : AUTH_MESSAGES.emailUnconfirmedFallback,
    };
  }

  return (
    <AuthLayout>
      <AuthCard
        key="login"
        mode="login"
        nextPath={nextPath}
        hasExplicitNext={hasExplicitNext}
        initialError={initialError}
        initialEmail={emailParam}
        signedOut={signedOut}
        deleted={deleted}
      />
    </AuthLayout>
  );
}
