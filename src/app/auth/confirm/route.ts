import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  buildRedirectWithPendingCookies,
  createRouteSupabaseClient,
} from "@/lib/supabase/auth-route-helpers";
import { resolveRequestOrigin } from "@/lib/supabase/request-origin";
import { isServiceUnavailableAuthError } from "@/modules/onboarding/errors";
import { getSafeNextPath } from "@/modules/onboarding/validation";

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "magiclink",
]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const rawNext = searchParams.get("next");
  const next = getSafeNextPath(rawNext, "/workspace");
  const publicOrigin = resolveRequestOrigin(request);

  const buildLoginUrl = (errorCode: string) => {
    const url = new URL("/login", publicOrigin);
    url.searchParams.set("error", errorCode);
    if (rawNext) {
      url.searchParams.set("next", next);
    }
    return url;
  };

  const expiredUrl = buildLoginUrl("link_expired");

  if (
    !tokenHash ||
    !rawType ||
    !VALID_EMAIL_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    return NextResponse.redirect(expiredUrl);
  }

  const cookieStore = await cookies();
  const routeClient = createRouteSupabaseClient(cookieStore);
  if (!routeClient) {
    console.error("Missing Supabase environment variables in /auth/confirm");
    return NextResponse.redirect(buildLoginUrl("service_unavailable"));
  }

  const { supabase, pendingCookies, pendingHeaders } = routeClient;

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });

    if (error) {
      const targetUrl = isServiceUnavailableAuthError(error)
        ? buildLoginUrl("service_unavailable")
        : expiredUrl;
      return buildRedirectWithPendingCookies(
        targetUrl,
        pendingCookies,
        pendingHeaders,
        { stripSessionCookies: true }
      );
    }

    if (!data.user || !data.user.email_confirmed_at) {
      if (
        data.user &&
        !data.user.email_confirmed_at &&
        typeof supabase.auth.signOut === "function"
      ) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
      return buildRedirectWithPendingCookies(
        expiredUrl,
        pendingCookies,
        pendingHeaders,
        { stripSessionCookies: true }
      );
    }

    const { error: ensureError } = await supabase.rpc("ensure_student");
    if (ensureError) {
      console.error("ensure_student failed in /auth/confirm:", ensureError);
    }

    return buildRedirectWithPendingCookies(
      new URL(next, publicOrigin),
      pendingCookies,
      pendingHeaders
    );
  } catch (error) {
    console.error("/auth/confirm failed:", error);
    return buildRedirectWithPendingCookies(
      buildLoginUrl("service_unavailable"),
      pendingCookies,
      pendingHeaders,
      { stripSessionCookies: true }
    );
  }
}
