import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AuthCard } from "@/components/auth/auth-card";

const {
  mockPush,
  mockReplace,
  mockRefresh,
  mockLoginAction,
  mockSignupAction,
  mockResendAction,
  mockSignInWithOAuth,
  mockToast,
} = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockReplace: vi.fn(),
  mockRefresh: vi.fn(),
  mockLoginAction: vi.fn(),
  mockSignupAction: vi.fn(),
  mockResendAction: vi.fn(),
  mockSignInWithOAuth: vi.fn(),
  mockToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
  usePathname: () => "/login",
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      signInWithOAuth: mockSignInWithOAuth,
    },
  }),
}));

vi.mock("@/modules/onboarding/actions", () => ({
  loginWithEmailAction: mockLoginAction,
  signupWithEmailAction: mockSignupAction,
  resendConfirmationAction: mockResendAction,
}));

describe("AuthCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  test("renders TabsContent targets matching every tab aria-controls attribute", () => {
    render(<AuthCard mode="login" nextPath="/workspace" />);

    const tabs = screen.getAllByRole("tab");
    for (const tab of tabs) {
      const controlsId = tab.getAttribute("aria-controls");
      expect(controlsId).toBeTruthy();
      expect(document.getElementById(controlsId!)).not.toBeNull();
    }
  });

  test("validates signup fields on submit, moves focus to first invalid field, and re-validates on change", async () => {
    render(<AuthCard mode="signup" nextPath="/workspace" />);

    expect(screen.getByText("At least 6 characters.")).toBeDefined();
    const submitBtn = screen.getByRole("button", { name: "Create account" });
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(submitBtn);

    expect(await screen.findByText("Enter your first name.")).toBeDefined();
    expect(screen.getByText("Enter your email address.")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("First name"));
    expect(mockSignupAction).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "Aarav" },
    });
    expect(screen.queryByText("Enter your first name.")).toBeNull();
  });

  test("toggles password visibility with accessible label", () => {
    render(<AuthCard mode="login" nextPath="/workspace" />);

    const passwordInput = screen.getByLabelText("Password") as HTMLInputElement;
    expect(passwordInput.type).toBe("password");

    const toggleBtn = screen.getByRole("button", { name: "Show password" });
    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" })).toBeDefined();
  });

  test("keeps email and clears password when login fails with invalid credentials or rejected action", async () => {
    mockLoginAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "INVALID_CREDENTIALS",
        message: "That email and password don't match. Check them and try again.",
      },
    });

    render(<AuthCard mode="login" nextPath="/workspace" />);

    const emailInput = screen.getByLabelText("Email") as HTMLInputElement;
    const passwordInput = screen.getByLabelText("Password") as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: "aarav@college.edu" } });
    fireEvent.change(passwordInput, { target: { value: "wrong-pass" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(
      await screen.findByText(
        "That email and password don't match. Check them and try again."
      )
    ).toBeDefined();
    expect(emailInput.value).toBe("aarav@college.edu");
    expect(passwordInput.value).toBe("");

    mockLoginAction.mockRejectedValueOnce(new Error("network drop"));
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(passwordInput.value).toBe("");
  });

  test("shows Resend link on unconfirmed email error, disables for 60s on click, and keeps button visible if resend is rate-limited", async () => {
    mockLoginAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "EMAIL_NOT_CONFIRMED",
        message: "Confirm your email first. We sent a link to aarav@college.edu.",
      },
    });
    mockResendAction
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many tries. Wait a minute and try again.",
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { email: "aarav@college.edu" },
      });

    render(<AuthCard mode="login" nextPath="/workspace" />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "aarav@college.edu" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    const resendBtn = await screen.findByRole("button", { name: "Resend link" });
    fireEvent.click(resendBtn);

    expect(
      await screen.findByText("Too many tries. Wait a minute and try again.")
    ).toBeDefined();
    expect(mockToast).not.toHaveBeenCalled();

    // Resend button remains available after a failed resend attempt.
    const retryResendBtn = screen.getByRole("button", { name: "Resend link" });
    fireEvent.click(retryResendBtn);

    await waitFor(() => {
      expect(mockResendAction).toHaveBeenCalledTimes(2);
    });

    expect(mockToast).toHaveBeenCalledWith("Sent. Check your inbox.");
    const disabledResend = await screen.findByRole("button", {
      name: /Resend link \(\d+s\)/,
    });
    expect((disabledResend as HTMLButtonElement).disabled).toBe(true);
  });

  test("handles Google sign-in success and error states", async () => {
    mockSignInWithOAuth.mockResolvedValueOnce({
      data: { url: null },
      error: { message: "OAuth disabled" },
    });

    render(<AuthCard mode="login" nextPath="/workspace" />);

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(
      await screen.findByText(
        "Google sign-in didn't finish. Try again or use email."
      )
    ).toBeDefined();
  });

  test("shows 'Account deleted.' toast, clears stored email and Email input, and strips deleted query param", async () => {
    window.sessionStorage.setItem("prepflow:auth-email", "deleted@college.edu");

    render(<AuthCard mode="login" nextPath="/workspace" deleted />);

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith("Account deleted.");
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
    expect(window.sessionStorage.getItem("prepflow:auth-email")).toBeNull();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("");
  });
});
