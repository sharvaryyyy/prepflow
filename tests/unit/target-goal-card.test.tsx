import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TargetGoalCard } from "@/components/onboarding/target-goal-card";

const { mockRefresh, mockSaveTargetGoalAction, mockToast } = vi.hoisted(
  () => ({
    mockRefresh: vi.fn(),
    mockSaveTargetGoalAction: vi.fn(),
    mockToast: vi.fn(),
  })
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: mockRefresh,
  }),
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("@/modules/onboarding/actions", () => ({
  saveTargetGoalAction: mockSaveTargetGoalAction,
}));

describe("TargetGoalCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveTargetGoalAction.mockReset();
    if (typeof Element !== "undefined" && !Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("validates fields on submit, focuses first invalid control, and re-validates on change", async () => {
    render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));

    expect(await screen.findByText("Choose your target tier.")).toBeDefined();
    expect(screen.getByText("Choose a target date.")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("Target tier"));
    expect(mockSaveTargetGoalAction).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2020-01-01" },
    });
    expect(screen.getByText("Choose a date after today.")).toBeDefined();

    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2099-06-15" },
    });
    expect(screen.queryByText("Choose a date after today.")).toBeNull();
  });

  test("commits goal via server action before showing Saved toast and summary card (INV-1)", async () => {
    const savedGoal = {
      id: "goal-1",
      student_id: "u1",
      role_track: "swe_tech" as const,
      target_tier: "product_startups" as const,
      target_companies: "Google, Razorpay",
      target_date: "2099-06-15",
      status: "active" as const,
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };
    mockSaveTargetGoalAction.mockResolvedValueOnce({
      ok: true,
      data: savedGoal,
    });

    render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
      />
    );

    fireEvent.click(screen.getByLabelText("Target tier"));
    fireEvent.click(
      await screen.findByRole("option", {
        name: "Product companies & startups",
      })
    );
    fireEvent.change(screen.getByLabelText("Target companies (optional)"), {
      target: { value: "Google, Razorpay" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2099-06-15" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));

    await waitFor(() => {
      expect(mockSaveTargetGoalAction).toHaveBeenCalledTimes(1);
    });

    const callArg = mockSaveTargetGoalAction.mock.calls[0]?.[0];
    expect(callArg).toMatchObject({
      roleTrack: "swe_tech",
      targetTier: "product_startups",
      targetCompanies: "Google, Razorpay",
      targetDate: "2099-06-15",
    });
    expect(typeof callArg.timezone).toBe("string");
    expect(callArg.timezone.length).toBeGreaterThan(0);

    expect(mockToast).toHaveBeenCalledWith("Saved.");
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Your target goal" })
    ).toBeDefined();
    expect(screen.getByText("Google, Razorpay")).toBeDefined();
  });

  test("preserves form inputs and shows destructive alert without toast on server error (INV-1)", async () => {
    mockSaveTargetGoalAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
      />
    );

    fireEvent.click(screen.getByLabelText("Target tier"));
    fireEvent.click(
      await screen.findByRole("option", { name: "FAANG / Big Tech" })
    );
    fireEvent.change(screen.getByLabelText("Target companies (optional)"), {
      target: { value: "Atlassian" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2099-06-15" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));

    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(mockToast).not.toHaveBeenCalled();
    expect(
      (screen.getByLabelText("Target companies (optional)") as HTMLInputElement)
        .value
    ).toBe("Atlassian");
    expect(
      (screen.getByLabelText("Target date") as HTMLInputElement).value
    ).toBe("2099-06-15");
  });

  test("supports editing an existing active goal, typing changes, and restoring values on Cancel", async () => {
    const activeGoal = {
      id: "goal-1",
      student_id: "u1",
      role_track: "swe_tech" as const,
      target_tier: "service_campus" as const,
      target_companies: "TCS",
      target_date: "2099-08-01",
      status: "active" as const,
      created_at: "2026-12-16T00:00:00Z",
      updated_at: "2026-12-16T00:00:00Z",
    };

    render(
      <TargetGoalCard
        initialGoal={activeGoal}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={true}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit goal" }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Update your target goal" })
    ).toBeDefined();

    fireEvent.change(screen.getByLabelText("Target companies (optional)"), {
      target: { value: "Infosys" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2099-09-15" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Your target goal" })
    ).toBeDefined();
    expect(screen.getByText("TCS")).toBeDefined();
    expect(screen.getByText("Aug 1, 2099")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Edit goal" }));
    expect(
      (screen.getByLabelText("Target companies (optional)") as HTMLInputElement)
        .value
    ).toBe("TCS");
    expect(
      (screen.getByLabelText("Target date") as HTMLInputElement).value
    ).toBe("2099-08-01");
  });

  test("locks captured studentTimezone against mocked browser timezone for min date and submit payload", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-16T20:00:00Z"));

    const OriginalDateTimeFormat = Intl.DateTimeFormat;
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function (
      this: unknown,
      locales?: Intl.LocalesArgument,
      options?: Intl.DateTimeFormatOptions
    ) {
      const instance = new OriginalDateTimeFormat(locales, options);
      if (!options?.timeZone) {
        return {
          format: instance.format.bind(instance),
          formatToParts: instance.formatToParts.bind(instance),
          formatRange: instance.formatRange.bind(instance),
          formatRangeToParts: instance.formatRangeToParts.bind(instance),
          resolvedOptions: () => ({
            ...instance.resolvedOptions(),
            timeZone: "Asia/Kolkata",
          }),
        } as Intl.DateTimeFormat;
      }
      return instance;
    } as typeof Intl.DateTimeFormat);

    mockSaveTargetGoalAction.mockResolvedValueOnce({
      ok: true,
      data: {
        id: "goal-ny",
        student_id: "u1",
        role_track: "swe_tech",
        target_tier: "faang_big_tech",
        target_companies: "",
        target_date: "2026-12-17",
        status: "active",
        created_at: "2026-12-16T20:00:00Z",
        updated_at: "2026-12-16T20:00:00Z",
      },
    });

    render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="America/New_York"
        timezoneCaptured={true}
      />
    );

    const dateInput = screen.getByLabelText("Target date") as HTMLInputElement;
    expect(dateInput.min).toBe("2026-12-17");

    fireEvent.click(screen.getByLabelText("Target tier"));
    fireEvent.click(
      await screen.findByRole("option", { name: "FAANG / Big Tech" })
    );
    fireEvent.change(dateInput, { target: { value: "2026-12-17" } });
    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));

    await waitFor(() => {
      expect(mockSaveTargetGoalAction).toHaveBeenCalledTimes(1);
    });
    expect(mockSaveTargetGoalAction).toHaveBeenCalledWith({
      roleTrack: "swe_tech",
      targetTier: "faang_big_tech",
      targetCompanies: "",
      targetDate: "2026-12-17",
      timezone: "America/New_York",
    });
  });

  test("validates targetCompanies > 200 chars and focuses input", async () => {
    render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
      />
    );

    fireEvent.click(screen.getByLabelText("Target tier"));
    fireEvent.click(
      await screen.findByRole("option", { name: "FAANG / Big Tech" })
    );
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText("Target tier"));
    });
    const companiesInput = screen.getByLabelText(
      "Target companies (optional)"
    ) as HTMLInputElement;
    fireEvent.change(companiesInput, { target: { value: "a".repeat(201) } });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2099-06-15" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));

    expect(
      await screen.findByText("Target companies must be 200 characters or fewer.")
    ).toBeDefined();
    expect(document.activeElement).toBe(companiesInput);
    expect(mockSaveTargetGoalAction).not.toHaveBeenCalled();
  });

  test("maps server fieldErrors to invalid field focus and falls back to serverError on unmapped keys", async () => {
    mockSaveTargetGoalAction
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Check the highlighted fields.",
          fieldErrors: { targetDate: "Choose a date after today." },
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "PrepFlow v1 supports SWE and tech tracks only.",
          fieldErrors: {
            roleTrack: "PrepFlow v1 supports SWE and tech tracks only.",
          },
        },
      });

    render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
      />
    );

    fireEvent.click(screen.getByLabelText("Target tier"));
    fireEvent.click(
      await screen.findByRole("option", { name: "FAANG / Big Tech" })
    );
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText("Target tier"));
    });
    const dateInput = screen.getByLabelText("Target date") as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: "2099-06-15" } });

    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
    expect(await screen.findByText("Choose a date after today.")).toBeDefined();
    expect(document.activeElement).toBe(dateInput);

    fireEvent.click(await screen.findByRole("button", { name: "Save goal" }));
    expect(
      await screen.findByText("PrepFlow v1 supports SWE and tech tracks only.")
    ).toBeDefined();
    expect(screen.queryByText("Choose a date after today.")).toBeNull();
  });

  test("handles rejected saveTargetGoalAction promise, loadError retry, and offline submit guard", async () => {
    const { rerender } = render(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
        loadError="Something went wrong on our side. Try again."
      />
    );

    expect(
      screen.getByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);

    rerender(
      <TargetGoalCard
        initialGoal={null}
        studentTimezone="Asia/Kolkata"
        timezoneCaptured={false}
      />
    );

    mockSaveTargetGoalAction.mockRejectedValueOnce(new Error("network drop"));

    fireEvent.click(screen.getByLabelText("Target tier"));
    fireEvent.click(
      await screen.findByRole("option", { name: "FAANG / Big Tech" })
    );
    fireEvent.change(screen.getByLabelText("Target companies (optional)"), {
      target: { value: "Stripe" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: "2099-06-15" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
    expect(
      await screen.findByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(mockToast).not.toHaveBeenCalled();
    expect(
      (screen.getByLabelText("Target companies (optional)") as HTMLInputElement)
        .value
    ).toBe("Stripe");

    const originalOnLine = Object.getOwnPropertyDescriptor(
      window.navigator,
      "onLine"
    );
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      get: () => false,
    });

    try {
      const submitBtn = await screen.findByRole("button", {
        name: "Save goal",
      });
      fireEvent.click(submitBtn);
      fireEvent.click(submitBtn);

      expect(mockToast).toHaveBeenCalledTimes(1);
      expect(mockToast).toHaveBeenCalledWith(
        "You're offline. We'll retry when you're back."
      );
      expect(
        await screen.findByText(
          "You're offline. Check your connection and try again."
        )
      ).toBeDefined();
    } finally {
      if (originalOnLine) {
        Object.defineProperty(window.navigator, "onLine", originalOnLine);
      } else {
        delete (window.navigator as { onLine?: boolean }).onLine;
      }
    }
  });
});
