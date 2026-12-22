import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  buildRedirectWithPendingCookies,
  createRouteSupabaseClient,
} from "@/lib/supabase/auth-route-helpers";
import { resolveRequestOrigin } from "@/lib/supabase/request-origin";
import { getSafeNextPath } from "@/modules/onboarding/validation";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const rawNext = searchParams.get("next");
  const next = getSafeNextPath(rawNext, "/workspace");
  const publicOrigin = resolveRequestOrigin(request);

  const buildLoginUrl = (errorCode: string, extraEmail?: string) => {
    const url = new URL("/login", publicOrigin);
    url.searchParams.set("error", errorCode);
    if (rawNext) {
      url.searchParams.set("next", next);
    }
    if (extraEmail) {
      url.searchParams.set("email", extraEmail);
    }
    return url;
  };

  const failureUrl = buildLoginUrl("google_failed");

  if (oauthError || !code) {
    return NextResponse.redirect(failureUrl);
  }

  const cookieStore = await cookies();
  const routeClient = createRouteSupabaseClient(cookieStore);
  if (!routeClient) {
    console.error("Missing Supabase environment variables in /auth/callback");
    return NextResponse.redirect(buildLoginUrl("service_unavailable"));
  }

  const { supabase, pendingCookies, pendingHeaders } = routeClient;

  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      return buildRedirectWithPendingCookies(
        failureUrl,
        pendingCookies,
        pendingHeaders,
        { stripSessionCookies: true }
      );
    }

    if (!data.user.email_confirmed_at) {
      const signOutResult = await supabase.auth
        .signOut()
        .catch((err) => ({ error: err }));
      if (signOutResult?.error) {
        console.error(
          "signOut failed for unconfirmed user in /auth/callback:",
          signOutResult.error
        );
      }
      const unconfirmedUrl = buildLoginUrl(
        "unconfirmed",
        data.user.email ?? undefined
      );
      return buildRedirectWithPendingCookies(
        unconfirmedUrl,
        pendingCookies,
        pendingHeaders,
        { stripSessionCookies: true }
      );
    }

    const { error: ensureError } = await supabase.rpc("ensure_student");
    if (ensureError) {
      console.error("ensure_student failed in /auth/callback:", ensureError);
    }

    return buildRedirectWithPendingCookies(
      new URL(next, publicOrigin),
      pendingCookies,
      pendingHeaders
    );
  } catch (error) {
    console.error("/auth/callback failed:", error);
    return buildRedirectWithPendingCookies(
      failureUrl,
      pendingCookies,
      pendingHeaders,
      { stripSessionCookies: true }
    );
  }
}
