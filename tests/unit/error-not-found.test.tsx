import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockRefresh } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

import AppError from "@/app/(app)/error";
import GlobalSegmentError from "@/app/error";
import NotFound from "@/app/not-found";

describe("Error boundaries and NotFound page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("AppError renders destructive alert and invokes router.refresh() + reset() on Try again", () => {
    const reset = vi.fn();
    render(<AppError error={new Error("boom")} reset={reset} />);

    expect(
      screen.getByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  test("GlobalSegmentError renders heading, main landmark, alert, and retries cleanly", () => {
    const reset = vi.fn();
    render(<GlobalSegmentError error={new Error("layout boom")} reset={reset} />);

    expect(screen.getByRole("main")).toBeDefined();
    expect(
      screen.getByRole("heading", { level: 1, name: "Something went wrong" })
    ).toBeDefined();
    expect(
      screen.getByText("Something went wrong on our side. Try again.")
    ).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  test("NotFound renders expected heading, guidance copy, and Go to Today link", () => {
    render(<NotFound />);

    expect(screen.getByRole("main")).toBeDefined();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "We couldn't find that page.",
      })
    ).toBeDefined();
    expect(
      screen.getByText("Check the web address or return to Today.")
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Go to Today" }).getAttribute("href")
    ).toBe("/workspace");
  });
});
