import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockRedirect, mockGetUser, mockRequireStudentOrRedirect } = vi.hoisted(
  () => {
    const redirect = vi.fn((url: string) => {
      const error = new Error(`NEXT_REDIRECT:${url}`) as Error & {
        digest: string;
      };
      error.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw error;
    });
    return {
      mockRedirect: redirect,
      mockGetUser: vi.fn(),
      mockRequireStudentOrRedirect: vi.fn(),
    };
  }
);

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/components/shell/app-shell", () => ({
  AppShell: ({
    displayName,
    email,
    pageTitle,
    children,
  }: {
    displayName: string;
    email: string;
    pageTitle?: string;
    children: React.ReactNode;
  }) => (
    <div
      data-testid="mock-app-shell"
      data-name={displayName}
      data-email={email}
      data-title={pageTitle}
    >
      {children}
    </div>
  ),
}));

import AppLayout from "@/app/(app)/layout";
import HomePage from "@/app/page";

describe("HomePage and AppLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("HomePage redirects confirmed users to /workspace and unconfirmed/null/errors to /login", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    await expect(HomePage()).rejects.toThrow("NEXT_REDIRECT:/workspace");

    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: null } },
    });
    await expect(HomePage()).rejects.toThrow("NEXT_REDIRECT:/login");

    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
    });
    await expect(HomePage()).rejects.toThrow("NEXT_REDIRECT:/login");

    mockGetUser.mockRejectedValueOnce(new Error("network down"));
    await expect(HomePage()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  test("AppLayout calls requireStudentOrRedirect('/workspace') and passes email fallback to AppShell", async () => {
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: null },
      student: { display_name: "Aarav" },
    });

    const element = await AppLayout({
      children: <span>Child</span>,
    });

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/workspace");
    expect(element.props.displayName).toBe("Aarav");
    expect(element.props.email).toBe("");
    expect(element.props.pageTitle).toBe("Today");
  });
});
