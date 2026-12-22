import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockExchangeCodeForSession,
  mockSignOut,
  mockRpc,
  mockCookieSet,
  mockCreateServerClient,
} = vi.hoisted(() => {
  const exchangeCodeForSession = vi.fn();
  const signOut = vi.fn().mockResolvedValue({ error: null });
  const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
  const cookieSet = vi.fn();

  const createServerClient = vi.fn(
    (
      _url: string,
      _key: string,
      options: {
        cookies: {
          setAll: (
            cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>,
            headers: Record<string, string>
          ) => void;
        };
      }
    ) => ({
      auth: {
        exchangeCodeForSession: async (code: string) => {
          const result = await exchangeCodeForSession(code);
          options.cookies.setAll(
            [{ name: "sb-test-auth-token", value: "session", options: { path: "/" } }],
            { "Cache-Control": "private, no-store" }
          );
          return result;
        },
        signOut: async () => {
          const result = await signOut();
          options.cookies.setAll(
            [{ name: "sb-test-auth-token", value: "", options: { path: "/", maxAge: 0 } }],
            { "Cache-Control": "private, no-store" }
          );
          return result;
        },
      },
      rpc,
    })
  );

  return {
    mockExchangeCodeForSession: exchangeCodeForSession,
    mockSignOut: signOut,
    mockRpc: rpc,
    mockCookieSet: cookieSet,
    mockCreateServerClient: createServerClient,
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [],
    set: mockCookieSet,
  }),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mockCreateServerClient,
}));

import { GET } from "@/app/auth/callback/route";

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  test("redirects to google_failed when oauth error or code is missing", async () => {
    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?error=access_denied")
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?error=google_failed"
    );
  });

  test("copies pending cookies and headers on unconfirmed-user signOut redirect", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: { id: "u1", email: "priya@college.edu", email_confirmed_at: null },
      },
      error: null,
    });

    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=oauth-code")
    );
    expect(mockSignOut).toHaveBeenCalled();
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?error=unconfirmed&email=priya%40college.edu"
    );
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.cookies.get("sb-test-auth-token")?.value).toBe("");
  });

  test("catches thrown exchangeCodeForSession or ensure_student errors and redirects to failureUrl", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockExchangeCodeForSession.mockRejectedValueOnce(new Error("network down"));

    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=oauth-code")
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?error=google_failed"
    );
    errorSpy.mockRestore();
  });

  test("logs ensure_student error and completes redirect on valid confirmed exchange", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: {
          id: "u1",
          email: "priya@college.edu",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
      error: null,
    });
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "rpc err" } });

    const res = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=oauth-code&next=https%3A%2F%2Fevil.com"
      )
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/workspace");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.cookies.get("sb-test-auth-token")?.value).toBe("session");
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test("resolves x-forwarded-host public origin, guards missing env, and strips session cookies if unconfirmed signOut errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: { id: "u1", email: "priya@college.edu", email_confirmed_at: null },
      },
      error: null,
    });
    mockSignOut.mockRejectedValueOnce(new Error("signOut failed"));

    const unconfirmedRes = await GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?code=oauth-code&next=%2Fsettings",
        {
          headers: {
            "x-forwarded-host": "app.prepflow.in",
            "x-forwarded-proto": "https",
          },
        }
      )
    );
    expect(unconfirmedRes.status).toBe(307);
    expect(unconfirmedRes.headers.get("location")).toBe(
      "https://app.prepflow.in/login?error=unconfirmed&next=%2Fsettings&email=priya%40college.edu"
    );
    expect(unconfirmedRes.cookies.get("sb-test-auth-token")).toBeUndefined();

    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const missingEnvRes = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=oauth-code")
    );
    expect(missingEnvRes.status).toBe(307);
    expect(missingEnvRes.headers.get("location")).toBe(
      "http://localhost:3000/login?error=service_unavailable"
    );
    errorSpy.mockRestore();
  });
});
