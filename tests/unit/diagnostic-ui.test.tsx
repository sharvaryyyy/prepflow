import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PracticeItem } from "@/modules/practice/types";

const {
  mockPush,
  mockRefresh,
  mockRedirect,
  mockToast,
  mockSubmitDiagnosticAction,
  mockSkipDiagnosticAction,
  mockRequireStudentOrRedirect,
  mockGetActiveTargetGoal,
  mockGetCompletedDiagnosticResults,
  mockGetMyReadinessScore,
  mockListTopicModules,
  mockListDiagnosticPracticeItems,
  mockLogTelemetryEvent,
} = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`) as Error & { digest: string };
    err.digest = `NEXT_REDIRECT;replace;${url};307;`;
    throw err;
  }),
  mockToast: vi.fn(),
  mockSubmitDiagnosticAction: vi.fn(),
  mockSkipDiagnosticAction: vi.fn(),
  mockRequireStudentOrRedirect: vi.fn(),
  mockGetActiveTargetGoal: vi.fn(),
  mockGetCompletedDiagnosticResults: vi.fn(),
  mockGetMyReadinessScore: vi.fn(),
  mockListTopicModules: vi.fn(),
  mockListDiagnosticPracticeItems: vi.fn(),
  mockLogTelemetryEvent: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: mockRefresh,
  }),
  usePathname: () => "/diagnostic",
  redirect: mockRedirect,
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("@/modules/onboarding/actions", () => ({
  submitDiagnosticAction: mockSubmitDiagnosticAction,
  skipDiagnosticAction: mockSkipDiagnosticAction,
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/modules/onboarding/goal", () => ({
  getActiveTargetGoal: mockGetActiveTargetGoal,
}));

vi.mock("@/modules/onboarding/telemetry", () => ({
  logTelemetryEvent: mockLogTelemetryEvent,
}));

vi.mock("@/modules/practice", () => ({
  getCompletedDiagnosticResults: mockGetCompletedDiagnosticResults,
  listDiagnosticPracticeItems: mockListDiagnosticPracticeItems,
}));

vi.mock("@/modules/readiness", () => ({
  getMyReadinessScore: mockGetMyReadinessScore,
}));

vi.mock("@/modules/roadmap", () => ({
  listTopicModules: mockListTopicModules,
}));

import DiagnosticPage from "@/app/(focus)/diagnostic/page";
import { DiagnosticFlow } from "@/components/diagnostic/diagnostic-flow";

function makeItems(count = 2): PracticeItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `diag-${idx + 1}`,
    topic_module_id: idx === 0 ? "dsa-arrays-hashing" : "core-cs-os",
    title: `Diagnostic Question ${idx + 1}`,
    prompt: `Question prompt ${idx + 1}`,
    format: "mcq" as const,
    difficulty: idx === 0 ? ("easy" as const) : ("medium" as const),
    is_diagnostic: true,
    diagnostic_order: idx + 1,
    estimated_seconds: 60,
    options: [
      { id: "a", text: `Option A${idx + 1}` },
      { id: "b", text: `Option B${idx + 1}` },
    ],
    status: "published" as const,
    archived_at: null,
    source: "PrepFlow Original",
    license: "CC-BY-4.0",
    created_at: "2026-12-15T00:00:00Z",
    updated_at: "2026-12-15T00:00:00Z",
  }));
}

describe("DiagnosticPage and DiagnosticFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStudentOrRedirect.mockResolvedValue({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Aarav",
        status: "onboarding",
        timezone: "Asia/Kolkata",
        timezone_captured_at: "2026-12-16T00:00:00Z",
      },
    });
    mockLogTelemetryEvent.mockResolvedValue({ ok: true, data: undefined });
    mockListTopicModules.mockResolvedValue({
      ok: true,
      data: [{ id: "dsa-arrays-hashing", title: "Arrays & Hashing" }],
    });
  });

  test("DiagnosticPage redirects to /workspace when no active TargetGoal exists", async () => {
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });

    await expect(DiagnosticPage()).rejects.toThrow("NEXT_REDIRECT:/workspace");
  });

  test("DiagnosticPage shows read-only DiagnosticSummary without retaking when already completed", async () => {
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
    });
    mockGetCompletedDiagnosticResults.mockResolvedValueOnce({
      ok: true,
      data: {
        attempts: [],
        feedback: [
          {
            practiceItemId: "diag-1",
            topicModuleId: "dsa-arrays-hashing",
            title: "Range Sum Queries",
            difficulty: "easy",
            diagnosticOrder: 1,
            selectedOptionId: "b",
            selectedOptionText: "Prefix sum",
            correctOptionId: "b",
            correctOptionText: "Prefix sum",
            isCorrect: true,
            explanation: "Prefix sum answers queries in O(1).",
          },
        ],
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
        state: "current",
        scored_attempts_count: 9,
        topic_modules_count: 19,
        topic_breakdown: {},
        computed_at: "2026-12-20T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
        updated_at: "2026-12-20T00:00:00Z",
      },
    });

    render(await DiagnosticPage());

    expect(
      screen.getByRole("heading", { level: 1, name: "Diagnostic complete" })
    ).toBeDefined();
    expect(screen.getByText("7 of 9")).toBeDefined();
    expect(screen.getByText("37%")).toBeDefined();
    expect(
      screen.getByText("Prefix sum answers queries in O(1).")
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: "Submit diagnostic" })).toBeNull();
  });

  test("DiagnosticPage renders DiagnosticErrorView with heading and Try again when readiness lookup fails on completed diagnostic", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: { id: "g1", status: "active" },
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
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    mockListTopicModules.mockResolvedValueOnce({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "modules down" },
    });

    render(await DiagnosticPage());

    expect(
      screen.getByRole("heading", { level: 1, name: "Baseline diagnostic" })
    ).toBeDefined();
    expect(
      screen.getByText("Something went wrong on our side. Try again.")
    ).toBeDefined();
    expect(screen.queryByText("Diagnostic complete")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test("countdown timer runs cleanly, announces <1:00 once, and warns at 0:00 without auto-submitting", () => {
    vi.useFakeTimers();
    const items = makeItems(2);

    render(<DiagnosticFlow items={items} initialSecondsRemaining={61} />);

    const timer = screen.getByTestId("diagnostic-timer");
    expect(timer.getAttribute("aria-live")).toBeNull();
    expect(timer.textContent).toContain("1:01");
    expect(timer.className).not.toContain("text-warning");

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(timer.textContent).toContain("0:59");
    expect(timer.className).toContain("text-warning");
    expect(screen.getByText("Less than one minute remaining.")).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(timer.textContent).toContain("0:00");
    expect(
      screen.getByText(
        "Suggested 9:00 is up. Take the time you need to finish and submit."
      )
    ).toBeDefined();
    expect(mockSubmitDiagnosticAction).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  test("Exit with unsaved progress opens AlertDialog with Cancel focused, preserves Back/Next and Skip state, and confirms exit", async () => {
    const items = makeItems(2);
    render(<DiagnosticFlow items={items} />);

    const progress = screen.getByRole("progressbar", {
      name: "Diagnostic progress",
    });
    expect(progress.getAttribute("aria-valuenow")).toBe("50");

    fireEvent.click(screen.getByText("Option A1"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("2 of 2")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("1 of 2")).toBeDefined();
    expect(
      (screen.getByRole("radio", { name: "Option A1" }) as HTMLInputElement)
        .getAttribute("aria-checked")
    ).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Exit" }));

    const cancelBtn = await screen.findByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancelBtn);

    fireEvent.click(cancelBtn);
    await waitFor(() => {
      expect(screen.queryByText("Leave the diagnostic?")).toBeNull();
    });
    expect(mockPush).not.toHaveBeenCalled();

    // Switching to Skip preserves unsaved progress and still triggers Exit confirmation.
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    const confirmBtn = await screen.findByRole("button", {
      name: "Exit diagnostic",
    });
    fireEvent.click(confirmBtn);
    expect(mockPush).toHaveBeenCalledWith("/workspace");
  });

  test("renders unavailable fallback when items array is empty", () => {
    render(<DiagnosticFlow items={[]} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Baseline diagnostic" })
    ).toBeDefined();
    expect(
      screen.getByText("Diagnostic questions are unavailable right now.")
    ).toBeDefined();
    expect(screen.getByRole("link", { name: "Back to Today" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: "Skip baseline diagnostic" })).toBeNull();
  });

  test("reuses idempotencyKey across SERVICE_UNAVAILABLE retry, rotates on VALIDATION_ERROR, and renders incorrect feedback", async () => {
    const items = makeItems(2);
    render(<DiagnosticFlow items={items} />);

    // Incomplete submit jumps to Q1.
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByText("Option B2"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Submit diagnostic" })
    );

    expect(screen.getByText("1 of 2")).toBeDefined();
    expect(
      screen.getByText(
        "Answer all 2 questions before submitting (question 1 is unanswered)."
      )
    ).toBeDefined();

    // Answer Q1 and submit -> SERVICE_UNAVAILABLE preserves key on retry.
    fireEvent.click(screen.getByText("Option A1"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    mockSubmitDiagnosticAction
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Couldn't save. Check your connection and try again.",
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "One or more diagnostic questions are invalid.",
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          alreadyCommitted: false,
          idempotencyKey: "k-rotated",
          attempts: [],
          totalCount: 2,
          correctCount: 1,
          feedback: [
            {
              practiceItemId: "diag-1",
              topicModuleId: "dsa-arrays-hashing",
              title: "Diagnostic Question 1",
              difficulty: "easy",
              diagnosticOrder: 1,
              selectedOptionId: "a",
              selectedOptionText: "Option A1",
              correctOptionId: "b",
              correctOptionText: "Option B1",
              isCorrect: false,
              explanation: "Because B1 is right.",
            },
            {
              practiceItemId: "diag-2",
              topicModuleId: "core-cs-os",
              title: "Diagnostic Question 2",
              difficulty: "medium",
              diagnosticOrder: 2,
              selectedOptionId: "b",
              selectedOptionText: "Option B2",
              correctOptionId: "b",
              correctOptionText: "Option B2",
              isCorrect: true,
              explanation: "Because B2 is right.",
            },
          ],
          readiness: {
            id: "rs-1",
            student_id: "u1",
            score: null,
            state: "uncalibrated",
            scored_attempts_count: 2,
            topic_modules_count: 19,
            topic_breakdown: {},
            computed_at: "2026-12-20T00:00:00Z",
            created_at: "2026-12-20T00:00:00Z",
            updated_at: "2026-12-20T00:00:00Z",
          },
        },
      });

    fireEvent.click(
      await screen.findByRole("button", { name: "Submit diagnostic" })
    );
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't save. Check your connection and try again.")
      ).toBeDefined();
    });
    expect(screen.queryByText("Diagnostic complete")).toBeNull();

    // Retry reuses exact same idempotencyKey; VALIDATION_ERROR rotates it for the next call.
    fireEvent.click(
      await screen.findByRole("button", { name: "Submit diagnostic" })
    );
    await waitFor(() => {
      expect(
        screen.getByText("One or more diagnostic questions are invalid.")
      ).toBeDefined();
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Submit diagnostic" })
    );
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Diagnostic complete" })
      ).toBeDefined();
    });

    const key1 = mockSubmitDiagnosticAction.mock.calls[0]?.[0]?.idempotencyKey;
    const key2 = mockSubmitDiagnosticAction.mock.calls[1]?.[0]?.idempotencyKey;
    const key3 = mockSubmitDiagnosticAction.mock.calls[2]?.[0]?.idempotencyKey;
    expect(key1).toBeTruthy();
    expect(key2).toBe(key1);
    expect(key3).not.toBe(key2);

    expect(screen.getByText("Incorrect")).toBeDefined();
    expect(screen.getByText(/Correct answer:/)).toBeDefined();
    expect(screen.getByText("Option B1")).toBeDefined();
    expect(screen.getByText("Because B1 is right.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Back to Today" })).toBeDefined();
  });

  test("skip self-rating validates all 3 categories, refreshes on already completed, and submits skipDiagnosticAction", async () => {
    const items = makeItems(2);
    render(<DiagnosticFlow items={items} />);

    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Skip baseline diagnostic",
      })
    ).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getAllByText("Choose your comfort level.")).toHaveLength(3);
    expect(mockSkipDiagnosticAction).not.toHaveBeenCalled();

    const beginnerLabels = screen.getAllByText("Beginner");
    const intermediateLabels = screen.getAllByText("Intermediate");
    const confidentLabels = screen.getAllByText("Confident");
    fireEvent.click(beginnerLabels[0]!);
    fireEvent.click(intermediateLabels[1]!);
    fireEvent.click(confidentLabels[2]!);

    mockSkipDiagnosticAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "DIAGNOSTIC_ALREADY_COMPLETED",
        message: "You already completed the baseline diagnostic.",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));

    await waitFor(() => {
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });

    mockSkipDiagnosticAction.mockResolvedValueOnce({
      ok: true,
      data: { skillProfile: [], readiness: null },
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Save and continue" })
    );

    await waitFor(() => {
      expect(mockSkipDiagnosticAction).toHaveBeenLastCalledWith({
        dsa: "beginner",
        core_cs: "intermediate",
        aptitude: "confident",
      });
    });
    expect(mockToast).toHaveBeenCalledWith("Saved.");
    expect(mockPush).toHaveBeenCalledWith("/workspace");
  });
});
