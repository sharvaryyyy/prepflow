import { createServerClient } from "@supabase/ssr";
import type { cookies } from "next/headers";
import { NextResponse } from "next/server";

export type PendingCookie = {
  name: string;
  value: string;
  options?: Record<string, unknown>;
};

export type RouteCookieStore = Awaited<ReturnType<typeof cookies>>;

const AUTH_SESSION_COOKIE_PATTERN = /^sb-[a-z0-9_-]+-auth-token(\.\d+)?$/i;

export function buildRedirectWithPendingCookies(
  url: URL,
  pendingCookies: PendingCookie[],
  pendingHeaders: Record<string, string>,
  options: { stripSessionCookies?: boolean } = {}
): NextResponse {
  const response = NextResponse.redirect(url);
  pendingCookies.forEach(({ name, value, options: cookieOptions }) => {
    if (
      options.stripSessionCookies &&
      AUTH_SESSION_COOKIE_PATTERN.test(name) &&
      value.length > 0
    ) {
      return;
    }
    response.cookies.set(name, value, cookieOptions);
  });
  Object.entries(pendingHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  return response;
}

export function createRouteSupabaseClient(cookieStore: RouteCookieStore) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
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
            // Cookies are still written onto the redirect response.
          }
        });
        Object.assign(pendingHeaders, headers);
      },
    },
  });

  return { supabase, pendingCookies, pendingHeaders };
}
