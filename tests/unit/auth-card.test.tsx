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

  test("handles Google sign-in success, explicit next redirectTo, catch rejection, and bfcache pageshow reset", async () => {
    const assignMock = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...window.location,
        origin: "http://localhost:3000",
        assign: assignMock,
      },
    });

    mockSignInWithOAuth.mockResolvedValueOnce({
      data: { url: "https://accounts.google.com/oauth" },
      error: null,
    });

    const { unmount } = render(
      <AuthCard mode="login" nextPath="/settings" hasExplicitNext />
    );

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(screen.getByText("Continuing with Google…")).toBeDefined();

    await waitFor(() => {
      expect(mockSignInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: {
          redirectTo: "http://localhost:3000/auth/callback?next=%2Fsettings",
        },
      });
      expect(assignMock).toHaveBeenCalledWith("https://accounts.google.com/oauth");
    });

    // Simulate browser back restoring page from bfcache.
    fireEvent(window, Object.assign(new Event("pageshow"), { persisted: true }));
    await waitFor(() => {
      expect(
        (screen.getByRole("button", { name: "Continue with Google" }) as HTMLButtonElement).disabled
      ).toBe(false);
    });
    unmount();

    mockSignInWithOAuth.mockRejectedValueOnce(new Error("oauth crash"));
    render(<AuthCard mode="login" nextPath="/workspace" />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(
      await screen.findByText(
        "Google sign-in didn't finish. Try again or use email."
      )
    ).toBeDefined();
    expect(
      (screen.getByRole("button", { name: "Continue with Google" }) as HTMLButtonElement).disabled
    ).toBe(false);
  });

  test("guards offline submission, resend, and Google sign-in cleanly", async () => {
    const onLineDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "onLine"
    );
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });

    try {
      render(
        <AuthCard
          mode="login"
          nextPath="/workspace"
          initialEmail="aarav@college.edu"
          initialError={{
            code: "EMAIL_NOT_CONFIRMED",
            message: "Confirm your email first. We sent a link to aarav@college.edu.",
          }}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Resend link" }));
      expect(mockToast).toHaveBeenCalledWith(
        "You're offline. We'll retry when you're back."
      );
      expect(
        screen.getByText("You're offline. Check your connection and try again.")
      ).toBeDefined();
      expect(mockResendAction).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "secret123" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Log in" }));
      expect(mockLoginAction).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
      expect(mockSignInWithOAuth).not.toHaveBeenCalled();
      expect(mockToast).toHaveBeenCalledTimes(1);
    } finally {
      if (onLineDescriptor) {
        Object.defineProperty(navigator, "onLine", onLineDescriptor);
      } else {
        Object.defineProperty(navigator, "onLine", {
          configurable: true,
          value: true,
        });
      }
    }
  });

  test("shows Signed out toast once and deleted suppresses signedOut", async () => {
    const { rerender } = render(
      <AuthCard mode="login" nextPath="/settings" hasExplicitNext signedOut />
    );

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith("Signed out.");
      expect(mockReplace).toHaveBeenCalledWith("/login?next=%2Fsettings");
    });

    vi.clearAllMocks();
    rerender(
      <AuthCard
        mode="login"
        nextPath="/workspace"
        signedOut
        deleted
        key="deleted-takes-precedence"
      />
    );
    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith("Account deleted.");
    });
    expect(mockToast).not.toHaveBeenCalledWith("Signed out.");
  });

  test("counts down 60s resend cooldown and handles rejected resend action", async () => {
    vi.useFakeTimers();
    try {
      mockResendAction
        .mockResolvedValueOnce({
          ok: true,
          data: { email: "aarav@college.edu" },
        })
        .mockRejectedValueOnce(new Error("network drop"));

      render(
        <AuthCard
          mode="login"
          nextPath="/workspace"
          initialEmail="aarav@college.edu"
          initialError={{
            code: "EMAIL_NOT_CONFIRMED",
            message: "Confirm your email first. We sent a link to aarav@college.edu.",
          }}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Resend link" }));
      await vi.waitFor(() => {
        expect(screen.getByText("Available again in 60s.")).toBeDefined();
      });

      await vi.advanceTimersByTimeAsync(60_000);
      expect(screen.getByRole("button", { name: "Resend link" })).toBeDefined();
      expect(screen.queryByText(/Available again in/)).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Resend link" }));
      await vi.waitFor(() => {
        expect(
          screen.getByText("Something went wrong on our side. Try again.")
        ).toBeDefined();
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("preserves EMAIL_NOT_CONFIRMED alert on client validation errors and handles signup/login success & server fieldErrors", async () => {
    render(
      <AuthCard
        mode="login"
        nextPath="/settings"
        hasExplicitNext
        initialEmail="aarav@college.edu"
        initialError={{
          code: "EMAIL_NOT_CONFIRMED",
          message: "Confirm your email first. We sent a link to aarav@college.edu.",
        }}
      />
    );

    // Submit without password -> EMAIL_NOT_CONFIRMED prompt & Resend remain intact.
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Enter your password.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Resend link" })).toBeDefined();

    // Switching tab via pointer or keyboard focus change preserves ?next=... via onValueChange.
    const signupTab = screen.getByRole("tab", { name: "Sign up" });
    fireEvent.mouseDown(signupTab, { button: 0 });
    fireEvent.click(signupTab);
    expect(mockPush).toHaveBeenCalledWith("/signup?next=%2Fsettings");

    mockPush.mockClear();
    fireEvent.focus(signupTab);
    expect(mockPush).toHaveBeenCalledWith("/signup?next=%2Fsettings");

    // Login SERVICE_UNAVAILABLE clears password per matrix, then login success clears stored email.
    mockLoginAction
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Something went wrong on our side. Try again.",
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { redirectTo: "/settings" },
      });

    window.sessionStorage.setItem("prepflow:auth-email", "aarav@college.edu");
    const passwordInput = screen.getByLabelText("Password") as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(passwordInput.value).toBe("");

    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => {
      expect(window.sessionStorage.getItem("prepflow:auth-email")).toBeNull();
      expect(mockReplace).toHaveBeenCalledWith("/settings");
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  test("handles signup action fieldErrors, server errors, rejection without clearing password, and success redirect", async () => {
    mockSignupAction
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Check fields.",
          fieldErrors: { password: "Password requires a symbol." },
        },
      })
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce({
        ok: true,
        data: {
          email: "aarav@college.edu",
          redirectTo: "/check-email?email=aarav%40college.edu&next=%2Froadmap",
        },
      });

    render(<AuthCard mode="signup" nextPath="/roadmap" hasExplicitNext />);

    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "Aarav" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "aarav@college.edu" },
    });
    const passwordInput = screen.getByLabelText("Password") as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("Password requires a symbol.")
    ).toBeDefined();
    expect(document.activeElement).toBe(passwordInput);

    fireEvent.click(
      await screen.findByRole("button", { name: "Create account" })
    );
    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(passwordInput.value).toBe("secret123");

    fireEvent.click(
      await screen.findByRole("button", { name: "Create account" })
    );
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        "/check-email?email=aarav%40college.edu&next=%2Froadmap"
      );
    });
    expect(window.sessionStorage.getItem("prepflow:auth-email")).toBeNull();
  });
});
