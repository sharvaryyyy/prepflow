import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeNextPath } from "@/modules/onboarding/validation";

type PendingCookie = {
  name: string;
  value: string;
  options?: Record<string, unknown>;
};

function buildRedirect(
  url: URL,
  pendingCookies: PendingCookie[],
  pendingHeaders: Record<string, string>
): NextResponse {
  const response = NextResponse.redirect(url);
  pendingCookies.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  Object.entries(pendingHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const next = getSafeNextPath(searchParams.get("next"), "/workspace");

  const failureUrl = new URL("/login", request.url);
  failureUrl.searchParams.set("error", "google_failed");
  if (searchParams.get("next")) {
    failureUrl.searchParams.set("next", next);
  }

  if (oauthError || !code) {
    return NextResponse.redirect(failureUrl);
  }

  const cookieStore = await cookies();
  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach((cookie) => {
            pendingCookies.push(cookie);
            try {
              cookieStore.set(cookie.name, cookie.value, cookie.options);
            } catch {
              // Cookies are still written onto the redirect response below.
            }
          });
          Object.assign(pendingHeaders, headers);
        },
      },
    }
  );

  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      return buildRedirect(failureUrl, pendingCookies, pendingHeaders);
    }

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut().catch(() => undefined);
      const unconfirmedUrl = new URL("/login", request.url);
      unconfirmedUrl.searchParams.set("error", "unconfirmed");
      if (data.user.email) {
        unconfirmedUrl.searchParams.set("email", data.user.email);
      }
      return buildRedirect(unconfirmedUrl, pendingCookies, pendingHeaders);
    }

    const { error: ensureError } = await supabase.rpc("ensure_student");
    if (ensureError) {
      console.error("ensure_student failed in /auth/callback:", ensureError);
    }

    return buildRedirect(
      new URL(next, request.url),
      pendingCookies,
      pendingHeaders
    );
  } catch (error) {
    console.error("/auth/callback failed:", error);
    return buildRedirect(failureUrl, pendingCookies, pendingHeaders);
  }
}
