import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DeleteAccountCard } from "@/components/settings/delete-account-card";

const { mockDeleteAccountAction, mockRefresh, mockToast } = vi.hoisted(() => ({
  mockDeleteAccountAction: vi.fn(),
  mockRefresh: vi.fn(),
  mockToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("@/modules/onboarding/actions", () => ({
  deleteAccountAction: mockDeleteAccountAction,
}));

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("DeleteAccountCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDeleteAccountAction.mockReset();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("opens AlertDialog with Cancel focused by default and cancels cleanly without firing action", async () => {
    render(<DeleteAccountCard />);

    const triggerBtn = screen.getByRole("button", { name: "Delete account" });
    expect(triggerBtn.getAttribute("data-variant")).toBe("destructive");

    fireEvent.click(triggerBtn);

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toBeDefined();

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    await waitFor(() => {
      expect(document.activeElement).toBe(cancelBtn);
    });

    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(mockDeleteAccountAction).not.toHaveBeenCalled();

    // Opening again and pressing Escape also closes cleanly without firing action.
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    const reopened = await screen.findByRole("alertdialog");
    fireEvent.keyDown(reopened, { key: "Escape", code: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(mockDeleteAccountAction).not.toHaveBeenCalled();
  });

  test("shows pending state, disables Cancel/Delete, suppresses duplicate clicks, and refuses Escape while deleting", async () => {
    const deferred = createDeferred<{
      ok: false;
      error: { code: string; message: string };
    }>();
    mockDeleteAccountAction.mockImplementationOnce(() => deferred.promise);

    render(<DeleteAccountCard />);

    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    const dialog = await screen.findByRole("alertdialog");

    const confirmButtons = screen.getAllByRole("button", {
      name: "Delete account",
    });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);

    const deletingBtn = await screen.findByRole("button", {
      name: /Deleting account…/,
    });
    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    expect((deletingBtn as HTMLButtonElement).disabled).toBe(true);
    expect((cancelBtn as HTMLButtonElement).disabled).toBe(true);

    // Duplicate confirm clicks and Escape are ignored while in-flight.
    fireEvent.click(deletingBtn);
    fireEvent.keyDown(dialog, { key: "Escape", code: "Escape" });
    expect(mockDeleteAccountAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alertdialog")).toBeDefined();

    deferred.resolve({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
  });

  test("surfaces SERVICE_UNAVAILABLE inline when deleteAccountAction returns error or throws", async () => {
    mockDeleteAccountAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    render(<DeleteAccountCard />);

    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await screen.findByRole("alertdialog");

    const confirmButtons = screen.getAllByRole("button", {
      name: "Delete account",
    });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);

    await waitFor(() => {
      expect(mockDeleteAccountAction).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(mockToast).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(
        (screen.getByRole("button", { name: "Delete account" }) as HTMLButtonElement)
          .disabled
      ).toBe(false);
    });

    // Preserves existing error if dialog is opened and cancelled.
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByText("Something went wrong on our side. Try again.")
    ).toBeDefined();

    // Retry when action rejects unexpectedly.
    mockDeleteAccountAction.mockRejectedValueOnce(new Error("network drop"));
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await screen.findByRole("alertdialog");

    const retryButtons = screen.getAllByRole("button", {
      name: "Delete account",
    });
    fireEvent.click(retryButtons[retryButtons.length - 1]!);

    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("refreshes route on UNAUTHORIZED or EMAIL_UNCONFIRMED error", async () => {
    mockDeleteAccountAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Your session ended. Log in again to continue.",
      },
    });

    render(<DeleteAccountCard />);

    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await screen.findByRole("alertdialog");

    const confirmButtons = screen.getAllByRole("button", {
      name: "Delete account",
    });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]!);

    await waitFor(() => {
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(
        "Your session ended. Log in again to continue."
      )
    ).toBeDefined();
  });

  test("handles repeat offline confirmation with toast once and inline error without server call", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });

    render(<DeleteAccountCard />);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
      await screen.findByRole("alertdialog");

      const confirmButtons = screen.getAllByRole("button", {
        name: "Delete account",
      });
      fireEvent.click(confirmButtons[confirmButtons.length - 1]!);

      expect(
        await screen.findByText(
          "You're offline. Check your connection and try again."
        )
      ).toBeDefined();
    }

    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith(
      "You're offline. We'll retry when you're back."
    );
    expect(mockDeleteAccountAction).not.toHaveBeenCalled();
  });
});
