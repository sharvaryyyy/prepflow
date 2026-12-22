import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockVerifyOtp,
  mockRpc,
  mockCookieSet,
  mockCreateServerClient,
} = vi.hoisted(() => {
  const verifyOtp = vi.fn();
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
        verifyOtp: async (params: { type: string; token_hash: string }) => {
          const result = await verifyOtp(params);
          options.cookies.setAll(
            [{ name: "sb-test-auth-token", value: "confirmed-session", options: { path: "/" } }],
            { "Cache-Control": "private, no-store" }
          );
          return result;
        },
      },
      rpc,
    })
  );

  return {
    mockVerifyOtp: verifyOtp,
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

import { GET } from "@/app/auth/confirm/route";

describe("GET /auth/confirm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  test("rejects non-confirmation otp types such as recovery, invite, and email_change", async () => {
    for (const type of ["recovery", "invite", "email_change"]) {
      const res = await GET(
        new NextRequest(
          `http://localhost:3000/auth/confirm?token_hash=abc&type=${type}`
        )
      );
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://localhost:3000/login?error=link_expired"
      );
    }
    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  test("redirects to link_expired without leaking session cookies when email_confirmed_at is missing", async () => {
    mockVerifyOtp.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: null } },
      error: null,
    });

    const res = await GET(
      new NextRequest(
        "http://localhost:3000/auth/confirm?token_hash=abc&type=signup"
      )
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?error=link_expired"
    );
    expect(res.cookies.get("sb-test-auth-token")).toBeUndefined();
  });

  test("maps Auth 5xx and thrown verifyOtp errors to service_unavailable instead of link_expired", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockVerifyOtp.mockResolvedValueOnce({
      data: { user: null },
      error: { status: 503, name: "AuthRetryableFetchError", message: "fetch failed" },
    });

    const res5xx = await GET(
      new NextRequest(
        "http://localhost:3000/auth/confirm?token_hash=abc&type=email"
      )
    );
    expect(res5xx.status).toBe(307);
    expect(res5xx.headers.get("location")).toBe(
      "http://localhost:3000/login?error=service_unavailable"
    );

    mockVerifyOtp.mockRejectedValueOnce(new Error("upstream 502"));
    const resThrown = await GET(
      new NextRequest(
        "http://localhost:3000/auth/confirm?token_hash=abc&type=email"
      )
    );
    expect(resThrown.status).toBe(307);
    expect(resThrown.headers.get("location")).toBe(
      "http://localhost:3000/login?error=service_unavailable"
    );
    errorSpy.mockRestore();
  });

  test("uses x-forwarded-host/proto public origin and guards missing env vars cleanly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;

    const missingEnvRes = await GET(
      new NextRequest("http://localhost:3000/auth/confirm?token_hash=abc&type=email", {
        headers: {
          "x-forwarded-host": "app.prepflow.in",
          "x-forwarded-proto": "https",
        },
      })
    );
    expect(missingEnvRes.status).toBe(307);
    expect(missingEnvRes.headers.get("location")).toBe(
      "https://app.prepflow.in/login?error=service_unavailable"
    );
    errorSpy.mockRestore();
  });

  test("verifies signup/email/magiclink, logs ensure_student error if any, and redirects with cookies and headers", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockVerifyOtp.mockResolvedValueOnce({
      data: {
        user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" },
      },
      error: null,
    });
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "db hiccup" } });

    const res = await GET(
      new NextRequest(
        "http://localhost:3000/auth/confirm?token_hash=abc&type=signup&next=%2Fworkspace"
      )
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/workspace");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.cookies.get("sb-test-auth-token")?.value).toBe(
      "confirmed-session"
    );
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
