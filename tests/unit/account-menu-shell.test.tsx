import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockUsePathname, mockSetTheme, mockToastError, mockSignOutAction } =
  vi.hoisted(() => ({
    mockUsePathname: vi.fn(),
    mockSetTheme: vi.fn(),
    mockToastError: vi.fn(),
    mockSignOutAction: vi.fn(),
  }));

vi.mock("next/navigation", () => ({
  usePathname: mockUsePathname,
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "system", setTheme: mockSetTheme }),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: mockToastError }),
}));

vi.mock("@/modules/onboarding/actions", () => ({
  signOutAction: mockSignOutAction,
}));

import { AppShell } from "@/components/shell/app-shell";

function mockMatchMedia(isMobileWidth: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: isMobileWidth ? query.includes("767px") : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe("AppShell and AccountMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1280,
    });
    mockMatchMedia(false);
  });

  test("renders dynamic top-bar title 'Today' on /workspace and 'Settings' on /settings", () => {
    mockUsePathname.mockReturnValue("/workspace");
    const { rerender } = render(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Workspace content</div>
      </AppShell>
    );

    expect(
      screen.getByText("Today", { selector: '[data-slot="breadcrumb-page"]' })
    ).toBeDefined();

    mockUsePathname.mockReturnValue("/settings");
    rerender(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Settings content</div>
      </AppShell>
    );

    expect(
      screen.getByText("Settings", { selector: '[data-slot="breadcrumb-page"]' })
    ).toBeDefined();

    mockUsePathname.mockReturnValue("/roadmap");
    rerender(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Roadmap content</div>
      </AppShell>
    );

    expect(
      screen.getByText("Roadmap", { selector: '[data-slot="breadcrumb-page"]' })
    ).toBeDefined();
    const roadmapLink = screen
      .getAllByRole("link", { name: "Roadmap" })
      .find((el) => el.getAttribute("href") === "/roadmap");
    expect(roadmapLink).toBeDefined();
    expect(roadmapLink?.getAttribute("data-active")).toBe("true");

    mockUsePathname.mockReturnValue("/practice");
    rerender(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Practice content</div>
      </AppShell>
    );

    expect(
      screen.getByText("Practice", { selector: '[data-slot="breadcrumb-page"]' })
    ).toBeDefined();
    const practiceLink = screen
      .getAllByRole("link", { name: "Practice" })
      .find((el) => el.getAttribute("href") === "/practice");
    expect(practiceLink).toBeDefined();
    expect(practiceLink?.getAttribute("data-active")).toBe("true");
  });

  test("AccountMenu exposes a Settings link pointing to /settings", async () => {
    mockUsePathname.mockReturnValue("/workspace");
    render(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Workspace content</div>
      </AppShell>
    );

    const trigger = screen.getByRole("button", { name: "Account menu" });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);

    const settingsItem = await screen.findByRole("menuitem", {
      name: "Settings",
    });
    expect(settingsItem.getAttribute("href")).toBe("/settings");
  });

  test("closes mobile sidebar drawer when selecting Settings in AccountMenu", async () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 375,
    });
    mockMatchMedia(true);
    mockUsePathname.mockReturnValue("/workspace");

    render(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Workspace content</div>
      </AppShell>
    );

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));

    const accountMenuTrigger = await screen.findByRole("button", {
      name: "Account menu",
    });
    expect(screen.getByRole("link", { name: "Today" })).toBeDefined();

    fireEvent.pointerDown(accountMenuTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(accountMenuTrigger);

    const settingsItem = await screen.findByRole("menuitem", {
      name: "Settings",
    });
    fireEvent.click(settingsItem);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull();
    });
  });

  test("renders single main landmark, toggles sidebar, handles nested/fallback routes, and closes mobile drawer on sidebar nav click", async () => {
    mockUsePathname.mockReturnValue("/practice/two-sum");
    const { rerender } = render(
      <AppShell displayName="Aarav" email="aarav@college.edu" pageTitle="Custom">
        <div>Practice content</div>
      </AppShell>
    );

    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByText("Practice", { selector: '[data-slot="breadcrumb-page"]' })
    ).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));

    mockUsePathname.mockReturnValue("/unknown");
    rerender(
      <AppShell displayName="Aarav" email="aarav@college.edu" pageTitle="Custom">
        <div>Fallback</div>
      </AppShell>
    );
    expect(
      screen.getByText("Custom", { selector: '[data-slot="breadcrumb-page"]' })
    ).toBeDefined();

    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 375,
    });
    mockMatchMedia(true);
    mockUsePathname.mockReturnValue("/workspace");
    rerender(
      <AppShell displayName="Aarav" email="aarav@college.edu">
        <div>Mobile</div>
      </AppShell>
    );

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const roadmapMobileLink = await screen.findByRole("link", { name: "Roadmap" });
    fireEvent.click(roadmapMobileLink);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  test("AccountMenu handles theme switching, signOut failure toast, and empty/surrogate initials", async () => {
    mockUsePathname.mockReturnValue("/workspace");
    mockSignOutAction.mockRejectedValueOnce(new Error("signout down"));

    render(
      <AppShell displayName="" email="🚀user@college.edu">
        <div>Workspace</div>
      </AppShell>
    );

    expect(screen.getByText("Student")).toBeDefined();
    expect(screen.getByText("🚀")).toBeDefined();

    const trigger = screen.getByRole("button", { name: "Account menu" });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);

    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Light" }));
    expect(mockSetTheme).toHaveBeenCalledWith("light");

    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);

    const signOutItem = await screen.findByRole("menuitem", { name: "Sign out" });
    fireEvent.click(signOutItem);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        "Something went wrong on our side. Try again."
      );
    });
  });
});
