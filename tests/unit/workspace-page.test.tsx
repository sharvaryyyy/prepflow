import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockRequireStudentOrRedirect, mockLogTelemetryEvent } = vi.hoisted(
  () => ({
    mockRequireStudentOrRedirect: vi.fn(),
    mockLogTelemetryEvent: vi.fn(),
  })
);

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/modules/onboarding/telemetry", () => ({
  logTelemetryEvent: mockLogTelemetryEvent,
}));

import WorkspacePage from "@/app/(app)/workspace/page";

describe("WorkspacePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogTelemetryEvent.mockResolvedValue({ ok: true, data: undefined });
  });

  test("emits onboarding_started when student status is onboarding", async () => {
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Aarav",
        status: "onboarding",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    });

    render(await WorkspacePage());

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/workspace");
    expect(mockLogTelemetryEvent).toHaveBeenCalledWith("onboarding_started");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Aarav."
    );
  });

  test("does not emit onboarding_started when student status is active", async () => {
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Aarav",
        status: "active",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    });

    render(await WorkspacePage());

    expect(mockLogTelemetryEvent).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Welcome, Aarav."
    );
  });

  test("logs error and still renders workspace when logTelemetryEvent returns ok: false", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRequireStudentOrRedirect.mockResolvedValueOnce({
      user: { id: "u1", email: "aarav@college.edu" },
      student: {
        id: "u1",
        display_name: "Meera",
        status: "onboarding",
        created_at: "2026-12-14T00:00:00Z",
        updated_at: "2026-12-14T00:00:00Z",
      },
    });
    mockLogTelemetryEvent.mockResolvedValueOnce({
      ok: false,
      error: { code: "TELEMETRY_FAILED", message: "Could not record telemetry event." },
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
