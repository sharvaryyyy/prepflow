import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeNextPath } from "@/modules/onboarding/validation";

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "magiclink",
]);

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
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const next = getSafeNextPath(searchParams.get("next"), "/workspace");

  const expiredUrl = new URL("/login", request.url);
  expiredUrl.searchParams.set("error", "link_expired");
  if (searchParams.get("next")) {
    expiredUrl.searchParams.set("next", next);
  }

  if (
    !tokenHash ||
    !rawType ||
    !VALID_EMAIL_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    return NextResponse.redirect(expiredUrl);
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
    const { data, error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });

    if (error || !data.user || !data.user.email_confirmed_at) {
      return buildRedirect(expiredUrl, pendingCookies, pendingHeaders);
    }

    const { error: ensureError } = await supabase.rpc("ensure_student");
    if (ensureError) {
      console.error("ensure_student failed in /auth/confirm:", ensureError);
    }

    return buildRedirect(
      new URL(next, request.url),
      pendingCookies,
      pendingHeaders
    );
  } catch (error) {
    console.error("/auth/confirm failed:", error);
    return buildRedirect(expiredUrl, pendingCookies, pendingHeaders);
  }
}
