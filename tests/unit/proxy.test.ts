import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockGetUser, mockCreateServerClient } = vi.hoisted(() => {
  const getUser = vi.fn();
  const createServerClient = vi.fn(
    (
      _url: string,
      _key: string,
      options: {
        cookies: {
          setAll?: (
            cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>,
            headers: Record<string, string>
          ) => void;
        };
      }
    ) => {
      options.cookies.setAll?.(
        [{ name: "sb-test-auth-token", value: "refreshed", options: { path: "/" } }],
        {
          "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
          Pragma: "no-cache",
        }
      );
      return {
        auth: { getUser },
      };
    }
  );
  return { mockGetUser: getUser, mockCreateServerClient: createServerClient };
});

vi.mock("@supabase/ssr", () => ({
  createServerClient: mockCreateServerClient,
}));

import { hasAuthSessionCookie, updateSession } from "@/lib/supabase/proxy";

describe("hasAuthSessionCookie", () => {
  test("ignores PKCE code-verifier cookies and empty values", () => {
    expect(
      hasAuthSessionCookie([
        { name: "sb-abc-auth-token-code-verifier", value: "xyz" },
        { name: "sb-abc-auth-token", value: "" },
      ])
    ).toBe(false);
  });

  test("detects standard and chunked Supabase session cookies", () => {
    expect(
      hasAuthSessionCookie([{ name: "sb-abc-auth-token", value: "jwt" }])
    ).toBe(true);
    expect(
      hasAuthSessionCookie([{ name: "sb-abc-auth-token.0", value: "chunk" }])
    ).toBe(true);
  });
});

describe("updateSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  test("redirects / to /login when logged out and /workspace when confirmed", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const loggedOut = await updateSession(new NextRequest("http://localhost:3000/"));
    expect(loggedOut.status).toBe(307);
    expect(loggedOut.headers.get("location")).toBe("http://localhost:3000/login");

    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    const loggedIn = await updateSession(new NextRequest("http://localhost:3000/"));
    expect(loggedIn.status).toBe(307);
    expect(loggedIn.headers.get("location")).toBe("http://localhost:3000/workspace");
  });

  test("redirects plain unauthenticated /workspace visit without session-ended message", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const res = await updateSession(
      new NextRequest("http://localhost:3000/workspace?tab=1")
    );
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/workspace?tab=1");
    expect(location.searchParams.get("reason")).toBeNull();
  });

  test("redirects expired session /workspace visit with reason=session_ended and next", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const req = new NextRequest("http://localhost:3000/workspace", {
      headers: { cookie: "sb-project-auth-token=expired-jwt" },
    });
    const res = await updateSession(req);
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/workspace");
    expect(location.searchParams.get("reason")).toBe("session_ended");
  });

  test("redirects unconfirmed session on /workspace to /login?error=unconfirmed and deletes auth cookies", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: null,
        },
      },
      error: null,
    });
    const res = await updateSession(
      new NextRequest("http://localhost:3000/workspace", {
        headers: { cookie: "sb-project-auth-token=unconfirmed-jwt" },
      })
    );
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("error")).toBe("unconfirmed");
    expect(location.searchParams.get("email")).toBe("aarav@college.edu");
    expect(location.searchParams.get("next")).toBe("/workspace");
    expect(res.cookies.get("sb-project-auth-token")?.value).toBe("");
  });

  test("does not clear cookies or redirect to session_ended on 5xx or thrown getUser errors", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 503, name: "AuthRetryableFetchError", message: "fetch failed" },
    });
    const req1 = new NextRequest("http://localhost:3000/workspace", {
      headers: { cookie: "sb-project-auth-token=valid-jwt" },
    });
    const res1 = await updateSession(req1);
    expect(res1.status).toBe(200);
    expect(res1.headers.get("location")).toBeNull();

    mockGetUser.mockRejectedValueOnce(new Error("network down"));
    const req2 = new NextRequest("http://localhost:3000/workspace", {
      headers: { cookie: "sb-project-auth-token=valid-jwt" },
    });
    const res2 = await updateSession(req2);
    expect(res2.status).toBe(200);
    expect(res2.headers.get("location")).toBeNull();
  });

  test("redirects logged-in visits on /login and /signup to safe next or /workspace", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });

    const res1 = await updateSession(
      new NextRequest("http://localhost:3000/login?next=https://evil.com")
    );
    expect(res1.status).toBe(307);
    expect(res1.headers.get("location")).toBe("http://localhost:3000/workspace");

    const res2 = await updateSession(
      new NextRequest("http://localhost:3000/signup")
    );
    expect(res2.status).toBe(307);
    expect(res2.headers.get("location")).toBe("http://localhost:3000/workspace");
  });

  test("propagates cache-control headers from @supabase/ssr setAll", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    const res = await updateSession(
      new NextRequest("http://localhost:3000/workspace")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
  });

  test("protects /settings for unauthenticated, unconfirmed, and confirmed requests", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const unauth = await updateSession(
      new NextRequest("http://localhost:3000/settings")
    );
    expect(unauth.status).toBe(307);
    const unauthLoc = new URL(unauth.headers.get("location")!);
    expect(unauthLoc.pathname).toBe("/login");
    expect(unauthLoc.searchParams.get("next")).toBe("/settings");

    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email: "aarav@college.edu",
          email_confirmed_at: null,
        },
      },
      error: null,
    });
    const unconf = await updateSession(
      new NextRequest("http://localhost:3000/settings")
    );
    expect(unconf.status).toBe(307);
    const unconfLoc = new URL(unconf.headers.get("location")!);
    expect(unconfLoc.pathname).toBe("/login");
    expect(unconfLoc.searchParams.get("error")).toBe("unconfirmed");
    expect(unconfLoc.searchParams.get("next")).toBe("/settings");

    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    const okRes = await updateSession(
      new NextRequest("http://localhost:3000/settings")
    );
    expect(okRes.status).toBe(200);
  });

  test("propagates refreshed cookies and cache-control headers across redirects (buildRedirectWithCookies)", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const res = await updateSession(
      new NextRequest("http://localhost:3000/workspace")
    );
    expect(res.status).toBe(307);
    expect(res.cookies.get("sb-test-auth-token")?.value).toBe("refreshed");
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("Pragma")).toBe("no-cache");
  });

  test("preserves cookies and headers when @supabase/ssr invokes setAll more than once", async () => {
    mockCreateServerClient.mockImplementationOnce(
      (
        _url: string,
        _key: string,
        options: {
          cookies: {
            setAll?: (
              cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>,
              headers: Record<string, string>
            ) => void;
          };
        }
      ) => ({
        auth: {
          getUser: vi.fn(async () => {
            options.cookies.setAll?.(
              [{ name: "sb-test-auth-token.0", value: "chunk-0", options: { path: "/" } }],
              { "Cache-Control": "private, no-store" }
            );
            options.cookies.setAll?.(
              [{ name: "sb-test-auth-token.1", value: "chunk-1", options: { path: "/" } }],
              { Pragma: "no-cache" }
            );
            return {
              data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
            };
          }),
        },
      })
    );

    const res = await updateSession(
      new NextRequest("http://localhost:3000/workspace")
    );
    expect(res.status).toBe(200);
    expect(res.cookies.get("sb-test-auth-token.0")?.value).toBe("chunk-0");
    expect(res.cookies.get("sb-test-auth-token.1")?.value).toBe("chunk-1");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Pragma")).toBe("no-cache");
  });

  test("fails closed on protected routes when Supabase env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    const res = await updateSession(
      new NextRequest("http://localhost:3000/workspace?tab=overview")
    );
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("error")).toBe("service_unavailable");
    expect(location.searchParams.get("next")).toBe("/workspace?tab=overview");
  });
});
