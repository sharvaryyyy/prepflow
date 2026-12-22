import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestOrigin } from "@/lib/supabase/request-origin";
import { isServiceUnavailableAuthError } from "@/modules/onboarding/errors";
import { getSafeNextPath } from "@/modules/onboarding/validation";

const PROTECTED_PREFIXES = [
  "/workspace",
  "/settings",
  "/diagnostic",
  "/roadmap",
  "/practice",
  "/mocks",
  "/progress",
  "/ask",
];

const AUTH_ROUTES = ["/login", "/signup"];
const AUTH_SESSION_COOKIE_PATTERN = /^sb-[a-z0-9_-]+-auth-token(\.\d+)?$/i;

function isProtectedPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return PROTECTED_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

function isAuthRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return AUTH_ROUTES.some(
    (route) => normalized === route || normalized.startsWith(`${route}/`)
  );
}

export function hasAuthSessionCookie(
  cookies: Array<{ name: string; value: string }>
): boolean {
  return cookies.some(
    (cookie) =>
      AUTH_SESSION_COOKIE_PATTERN.test(cookie.name) && cookie.value.length > 0
  );
}

function buildRedirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);

  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  sourceResponse.headers.forEach((value, key) => {
    if (
      key.toLowerCase() === "cache-control" ||
      key.toLowerCase() === "pragma" ||
      key.toLowerCase() === "expires"
    ) {
      redirectResponse.headers.set(key, value);
    }
  });

  return redirectResponse;
}

function deleteAuthSessionCookies(
  request: NextRequest,
  response: NextResponse
): void {
  request.cookies.getAll().forEach((cookie) => {
    if (AUTH_SESSION_COOKIE_PATTERN.test(cookie.name)) {
      response.cookies.delete(cookie.name);
    }
  });
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { pathname, search } = request.nextUrl;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    if (isProtectedPath(pathname)) {
      const unavailableUrl = new URL("/login", resolveRequestOrigin(request));
      unavailableUrl.searchParams.set("error", "service_unavailable");
      unavailableUrl.searchParams.set("next", `${pathname}${search}`);
      return buildRedirectWithCookies(unavailableUrl, supabaseResponse);
    }
    return supabaseResponse;
  }

  const hadAuthCookie = hasAuthSessionCookie(request.cookies.getAll());

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        const previousCookies = supabaseResponse.cookies.getAll();
        const previousHeaders = new Headers(supabaseResponse.headers);
        supabaseResponse = NextResponse.next({
          request,
        });
        previousCookies.forEach((cookie) => {
          supabaseResponse.cookies.set(cookie);
        });
        previousHeaders.forEach((value, key) => {
          supabaseResponse.headers.set(key, value);
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // IMPORTANT: Refresh and verify session against the Auth server.
  // On 5xx/network outages, pass through without deleting cookies so (app)
  // Server Components fail closed via requireStudentOrRedirect() while keeping live sessions.
  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error && isServiceUnavailableAuthError(error)) {
      return supabaseResponse;
    }
    user = data.user;
  } catch {
    return supabaseResponse;
  }

  const isConfirmedUser = Boolean(user && user.email_confirmed_at);

  if (pathname === "/") {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = isConfirmedUser ? "/workspace" : "/login";
    targetUrl.search = "";
    return buildRedirectWithCookies(targetUrl, supabaseResponse);
  }

  if (isProtectedPath(pathname)) {
    const requestedPath = `${pathname}${search}`;

    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", requestedPath);
      if (hadAuthCookie) {
        loginUrl.searchParams.set("reason", "session_ended");
      }
      const response = buildRedirectWithCookies(loginUrl, supabaseResponse);
      if (hadAuthCookie) {
        deleteAuthSessionCookies(request, response);
      }
      return response;
    }

    if (!user.email_confirmed_at) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("error", "unconfirmed");
      loginUrl.searchParams.set("next", requestedPath);
      if (user.email) {
        loginUrl.searchParams.set("email", user.email);
      }
      const response = buildRedirectWithCookies(loginUrl, supabaseResponse);
      deleteAuthSessionCookies(request, response);
      return response;
    }
  }

  if (isAuthRoute(pathname) && isConfirmedUser) {
    const safeNext = getSafeNextPath(
      request.nextUrl.searchParams.get("next"),
      "/workspace"
    );
    const targetUrl = new URL(safeNext, resolveRequestOrigin(request));
    return buildRedirectWithCookies(targetUrl, supabaseResponse);
  }

  return supabaseResponse;
}
