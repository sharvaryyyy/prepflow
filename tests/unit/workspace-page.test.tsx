import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockRequireStudentOrRedirect,
  mockLogTelemetryEvent,
  mockGetActiveTargetGoal,
} = vi.hoisted(() => ({
  mockRequireStudentOrRedirect: vi.fn(),
  mockLogTelemetryEvent: vi.fn(),
  mockGetActiveTargetGoal: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/workspace",
}));

vi.mock("sonner", () => ({
  toast: vi.fn(),
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/modules/onboarding/telemetry", () => ({
  logTelemetryEvent: mockLogTelemetryEvent,
}));

vi.mock("@/modules/onboarding/goal", () => ({
  getActiveTargetGoal: mockGetActiveTargetGoal,
}));

vi.mock("@/modules/onboarding/actions", () => ({
  saveTargetGoalAction: vi.fn(),
}));

import WorkspacePage from "@/app/(app)/workspace/page";

describe("WorkspacePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogTelemetryEvent.mockResolvedValue({ ok: true, data: undefined });
    mockGetActiveTargetGoal.mockResolvedValue({ ok: true, data: null });
  });

  test("emits onboarding_started and shows target-goal form when student has no active goal", async () => {
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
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

    render(await WorkspacePage());

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/workspace");
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("onboarding_started");
    expect(mockGetActiveTargetGoal).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Aarav."
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Set your target goal" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Save goal" })).toBeDefined();
  });

  test("renders active goal summary when active goal exists and skips onboarding_started for active student", async () => {
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Aarav",
        status: "active",
        timezone: "Asia/Kolkata",
        timezone_captured_at: "2026-12-16T00:00:00Z",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-16T00:00:00Z",
      },
    });
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: {
        id: "goal-1",
        student_id: "u1",
        role_track: "swe_tech",
        target_tier: "faang_big_tech",
        target_companies: "Google, Atlassian",
        target_date: "2027-06-15",
        status: "active",
        created_at: "2026-12-16T00:00:00Z",
        updated_at: "2026-12-16T00:00:00Z",
      },
    });

    render(await WorkspacePage());

    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Aarav."
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Your target goal" })
    ).toBeDefined();
    expect(screen.getByText("FAANG / Big Tech")).toBeDefined();
    expect(screen.getByText("Google, Atlassian")).toBeDefined();
    expect(screen.getByText("Jun 15, 2027")).toBeDefined();
  });

  test("renders recoverable inline error alert when loading active goal fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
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
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    render(await WorkspacePage());

    expect(
      screen.getByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
    errorSpy.mockRestore();
  });

  test("logs error and still renders workspace when logTelemetryEvent returns ok: false", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Meera",
        status: "onboarding",
        timezone: "Asia/Kolkata",
        timezone_captured_at: null,
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    });
    mockLogTelemetryEvent.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "TELEMETRY_FAILED",
        message: "Could not record telemetry event.",
      },
    });

    render(await WorkspacePage());

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Meera."
    );
    errorSpy.mockRestore();
  });

  test("renders workspace even when telemetry throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Priya",
        status: "onboarding",
        timezone: "Asia/Kolkata",
        timezone_captured_at: null,
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    });
    mockLogTelemetryEvent.mockRejectedValueOnce(new Error("rpc timeout"));

    render(await WorkspacePage());

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Priya."
    );
    errorSpy.mockRestore();
  });
});
