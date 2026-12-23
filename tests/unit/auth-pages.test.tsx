import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { capturedAuthCardProps } = vi.hoisted(() => ({
  capturedAuthCardProps: vi.fn(),
}));

vi.mock("@/components/auth/auth-card", () => ({
  AuthCard: (props: Record<string, unknown>) => {
    capturedAuthCardProps(props);
    return <div data-testid="mock-auth-card">{String(props.mode)}</div>;
  },
}));

vi.mock("@/components/auth/auth-layout", () => ({
  AuthLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="auth-layout">{children}</div>
  ),
}));

vi.mock("@/components/a11y/route-heading", () => ({
  RouteHeading: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <h1 className={className}>{children}</h1>,
}));

import CheckEmailPage from "@/app/(auth)/check-email/page";
import LoginPage from "@/app/(auth)/login/page";
import SignupPage from "@/app/(auth)/signup/page";
import { CheckEmailCard } from "@/components/auth/check-email-card";

describe("Auth pages searchParams wiring and CheckEmailCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("LoginPage maps google_failed, service_unavailable, unconfirmed fallback, and signedOut/deleted/array params", async () => {
    render(
      await LoginPage({
        searchParams: Promise.resolve({
          error: "google_failed",
          next: ["/roadmap", "/practice"],
          email: "  aarav@college.edu  ",
          signedOut: "1",
        }),
      })
    );
    expect(capturedAuthCardProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: "login",
        nextPath: "/roadmap",
        hasExplicitNext: true,
        initialEmail: "aarav@college.edu",
        signedOut: true,
        deleted: false,
        initialError: {
          code: "GOOGLE_FAILED",
          message: "Google sign-in didn't finish. Try again or use email.",
        },
      })
    );

    render(
      await LoginPage({
        searchParams: Promise.resolve({ error: "service_unavailable" }),
      })
    );
    expect(capturedAuthCardProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        initialError: {
          code: "SERVICE_UNAVAILABLE",
          message: "Something went wrong on our side. Try again.",
        },
      })
    );

    render(
      await LoginPage({
        searchParams: Promise.resolve({
          error: "unconfirmed",
          email: "   ",
          next: "https://evil.com",
          deleted: "1",
        }),
      })
    );
    expect(capturedAuthCardProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nextPath: "/workspace",
        hasExplicitNext: false,
        initialEmail: "",
        deleted: true,
        initialError: {
          code: "EMAIL_NOT_CONFIRMED",
          message:
            "Confirm your email first. Check your inbox for the confirmation link.",
        },
      })
    );
  });

  test("SignupPage sanitizes next and computes hasExplicitNext from validated path", async () => {
    render(
      await SignupPage({
        searchParams: Promise.resolve({ next: "/practice/two-sum" }),
      })
    );
    expect(capturedAuthCardProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: "signup",
        nextPath: "/practice/two-sum",
        hasExplicitNext: true,
      })
    );

    render(
      await SignupPage({
        searchParams: Promise.resolve({ next: "/login/" }),
      })
    );
    expect(capturedAuthCardProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: "signup",
        nextPath: "/workspace",
        hasExplicitNext: false,
      })
    );
  });

  test("CheckEmailPage and CheckEmailCard handle email presence/fallback and hasExplicitNext Back link", async () => {
    const withEmail = await CheckEmailPage({
      searchParams: Promise.resolve({
        email: "  priya@college.edu  ",
        next: "/settings",
      }),
    });
    const { rerender } = render(withEmail);
    expect(
      screen.getByText(
        "We sent a confirmation link to priya@college.edu. Open it on this device to continue."
      )
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Back to log in" }).getAttribute("href")
    ).toBe("/login?next=%2Fsettings");

    const withoutEmail = await CheckEmailPage({
      searchParams: Promise.resolve({
        email: "   ",
        next: "https://evil.com",
      }),
    });
    rerender(withoutEmail);
    expect(
      screen.getByText(
        "We sent a confirmation link to your email address. Open it on this device to continue."
      )
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Back to log in" }).getAttribute("href")
    ).toBe("/login");

    rerender(<CheckEmailCard email="" hasExplicitNext nextPath="/roadmap" />);
    expect(
      screen.getByRole("link", { name: "Back to log in" }).getAttribute("href")
    ).toBe("/login?next=%2Froadmap");
  });
});
