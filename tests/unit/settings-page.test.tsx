import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockRequireStudentOrRedirect } = vi.hoisted(() => ({
  mockRequireStudentOrRedirect: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({
  toast: vi.fn(),
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/modules/onboarding/actions", () => ({
  deleteAccountAction: vi.fn(),
}));

import SettingsPage from "@/app/(app)/settings/page";

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStudentOrRedirect.mockResolvedValue({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Aarav",
        status: "onboarding",
        timezone: "Asia/Kolkata",
        timezone_captured_at: null,
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    });
  });

  test("enforces requireStudentOrRedirect('/settings') and renders Settings heading and Delete account card", async () => {
    render(await SettingsPage());

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/settings");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Settings"
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Delete account" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeDefined();
  });
});
