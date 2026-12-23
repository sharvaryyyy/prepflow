import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockUsePathname } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: mockUsePathname,
}));

import {
  resetRouteHeadingHistory,
  RouteHeading,
} from "@/components/a11y/route-heading";

describe("RouteHeading", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRouteHeadingHistory();
  });

  test("does not steal focus on initial load, then focuses h1 on route change across remounts", () => {
    mockUsePathname.mockReturnValue("/workspace");
    const { unmount } = render(
      <div>
        <button type="button">Nav link</button>
        <RouteHeading>Welcome, Aarav.</RouteHeading>
      </div>
    );

    expect(document.activeElement).not.toBe(screen.getByRole("heading"));

    // Focus stays on a persistent layout link before transitioning routes.
    const persistentButton = document.createElement("button");
    persistentButton.textContent = "Sidebar link";
    document.body.appendChild(persistentButton);
    persistentButton.focus();
    expect(document.activeElement).toBe(persistentButton);

    unmount();
    mockUsePathname.mockReturnValue("/roadmap");
    render(<RouteHeading>Roadmap</RouteHeading>);

    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1, name: "Roadmap" })
    );

    fireEvent.blur(screen.getByRole("heading"));
    persistentButton.remove();
  });

  test("focuses mounted RouteHeading when pathname updates in place", () => {
    mockUsePathname.mockReturnValue("/login");
    const { rerender } = render(<RouteHeading>Log in to PrepFlow</RouteHeading>);

    expect(document.activeElement).not.toBe(screen.getByRole("heading"));

    mockUsePathname.mockReturnValue("/signup");
    rerender(<RouteHeading>Create your account</RouteHeading>);

    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1, name: "Create your account" })
    );
  });
});
