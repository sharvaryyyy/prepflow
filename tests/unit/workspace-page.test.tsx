import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockRefresh,
  mockRequireStudentOrRedirect,
  mockLogTelemetryEvent,
  mockGetActiveTargetGoal,
  mockGetCompletedDiagnosticResults,
  mockGetMyReadinessScore,
  mockListMySkillProfileEntries,
} = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  mockRequireStudentOrRedirect: vi.fn(),
  mockLogTelemetryEvent: vi.fn(),
  mockGetActiveTargetGoal: vi.fn(),
  mockGetCompletedDiagnosticResults: vi.fn(),
  mockGetMyReadinessScore: vi.fn(),
  mockListMySkillProfileEntries: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: mockRefresh,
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

vi.mock("@/modules/onboarding/skill-profile", () => ({
  listMySkillProfileEntries: mockListMySkillProfileEntries,
}));

vi.mock("@/modules/onboarding/actions", () => ({
  saveTargetGoalAction: vi.fn(),
}));

vi.mock("@/modules/practice", () => ({
  getCompletedDiagnosticResults: mockGetCompletedDiagnosticResults,
}));

vi.mock("@/modules/readiness", () => ({
  getMyReadinessScore: mockGetMyReadinessScore,
}));

import WorkspacePage from "@/app/(app)/workspace/page";

const ACTIVE_GOAL = {
  id: "goal-1",
  student_id: "u1",
  role_track: "swe_tech",
  target_tier: "faang_big_tech",
  target_companies: "Google, Atlassian",
  target_date: "2027-06-15",
  status: "active",
  created_at: "2026-12-16T00:00:00Z",
  updated_at: "2026-12-16T00:00:00Z",
};

describe("WorkspacePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogTelemetryEvent.mockResolvedValue({ ok: true, data: undefined });
    mockGetActiveTargetGoal.mockResolvedValue({ ok: true, data: null });
    mockGetCompletedDiagnosticResults.mockResolvedValue({ ok: true, data: null });
    mockGetMyReadinessScore.mockResolvedValue({ ok: true, data: null });
    mockListMySkillProfileEntries.mockResolvedValue({ ok: true, data: [] });
  });

  test("emits onboarding_started and shows only target-goal Next-step card when student has no active goal", async () => {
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

    const { container } = render(await WorkspacePage());

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/workspace");
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("onboarding_started");
    expect(mockGetActiveTargetGoal).toHaveBeenCalledTimes(1);
    expect(mockGetCompletedDiagnosticResults).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Aarav."
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Set your target goal" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Save goal" })).toBeDefined();
    expect(
      screen.queryByRole("heading", { name: "Start baseline diagnostic" })
    ).toBeNull();
    expect(container.querySelectorAll(".bg-highlight-soft")).toHaveLength(1);
  });

  test("renders single Start baseline diagnostic Next-step card and Uncalibrated readiness after goal is saved", async () => {
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Aarav",
        status: "onboarding",
        timezone: "Asia/Kolkata",
        timezone_captured_at: "2026-12-16T00:00:00Z",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-16T00:00:00Z",
      },
    });
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: ACTIVE_GOAL,
    });

    const { container } = render(await WorkspacePage());

    expect(
      screen.getByRole("heading", { level: 2, name: "Your target goal" })
    ).toBeDefined();
    expect(screen.getByText("FAANG / Big Tech")).toBeDefined();
    expect(screen.getByText("Google, Atlassian")).toBeDefined();
    expect(screen.getByText("Jun 15, 2027")).toBeDefined();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Start baseline diagnostic",
      })
    ).toBeDefined();
    const ctaLink = screen.getByRole("link", {
      name: "Start baseline diagnostic",
    });
    expect(ctaLink.getAttribute("href")).toBe("/diagnostic");

    expect(
      screen.getByRole("heading", { level: 2, name: "Readiness" })
    ).toBeDefined();
    expect(screen.getAllByText("Uncalibrated").length).toBeGreaterThanOrEqual(1);
    expect(container.querySelectorAll(".bg-highlight-soft")).toHaveLength(1);
  });

  test("renders skipped self-ratings with Uncalibrated readiness and still allows taking diagnostic once", async () => {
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
      data: ACTIVE_GOAL,
    });
    mockGetMyReadinessScore.mockResolvedValueOnce({
      ok: true,
      data: {
        id: "rs-1",
        student_id: "u1",
        score: null,
        state: "uncalibrated",
        scored_attempts_count: 0,
        topic_modules_count: 19,
        topic_breakdown: {},
        computed_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
        updated_at: "2026-12-20T00:00:00Z",
      },
    });
    mockListMySkillProfileEntries.mockResolvedValueOnce({
      ok: true,
      data: [
        {
          id: "sp-1",
          student_id: "u1",
          category: "dsa",
          level: "beginner",
          source: "diagnostic_skip",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
        {
          id: "sp-2",
          student_id: "u1",
          category: "core_cs",
          level: "intermediate",
          source: "diagnostic_skip",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
        {
          id: "sp-3",
          student_id: "u1",
          category: "aptitude",
          level: "confident",
          source: "diagnostic_skip",
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        },
      ],
    });

    const { container } = render(await WorkspacePage());

    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "Start baseline diagnostic" })
    ).toBeDefined();
    expect(screen.getByText("Beginner")).toBeDefined();
    expect(screen.getByText("Intermediate")).toBeDefined();
    expect(screen.getByText("Confident")).toBeDefined();
    expect(container.querySelectorAll(".bg-highlight-soft")).toHaveLength(1);
  });

  test("renders calibrated readiness (current and stale) and completion summary without Next-step retake CTA", async () => {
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
      data: ACTIVE_GOAL,
    });
    mockGetCompletedDiagnosticResults.mockResolvedValueOnce({
      ok: true,
      data: {
        attempts: [],
        feedback: [],
        totalCount: 9,
        correctCount: 7,
      },
    });
    mockGetMyReadinessScore.mockResolvedValueOnce({
      ok: true,
      data: {
        id: "rs-1",
        student_id: "u1",
        score: 36.84,
        state: "stale",
        scored_attempts_count: 9,
        topic_modules_count: 19,
        topic_breakdown: {},
        computed_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
        updated_at: "2026-12-20T00:00:00Z",
      },
    });

    const { container } = render(await WorkspacePage());

    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();
    expect(screen.getByText("37%")).toBeDefined();
    expect(screen.getByText("Stale")).toBeDefined();
    expect(
      screen.getByText("Baseline diagnostic completed (7 of 9 correct)")
    ).toBeDefined();
    const summaryLink = screen.getByRole("link", {
      name: "View diagnostic summary",
    });
    expect(summaryLink.getAttribute("href")).toBe("/diagnostic");
    expect(
      screen.queryByRole("link", { name: "Start baseline diagnostic" })
    ).toBeNull();
    expect(container.querySelectorAll(".bg-highlight-soft")).toHaveLength(0);
  });

  test("renders ReadinessCard loadError with Try again retry when skillProfile or readiness fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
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
      data: ACTIVE_GOAL,
    });
    mockListMySkillProfileEntries.mockResolvedValueOnce({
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
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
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
