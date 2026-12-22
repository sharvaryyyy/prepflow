import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { RoadmapWithItems, WeakTopicFlagRecord } from "@/modules/roadmap";

const {
  mockRefresh,
  mockRequireStudentOrRedirect,
  mockGetActiveTargetGoal,
  mockEnsureMyRoadmap,
  mockListMyPracticeAttempts,
  mockListPublishedPracticeItemCountsByTopic,
  mockListMyOpenWeakTopicFlags,
  mockToggleRoadmapMilestoneAction,
} = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  mockRequireStudentOrRedirect: vi.fn(),
  mockGetActiveTargetGoal: vi.fn(),
  mockEnsureMyRoadmap: vi.fn(),
  mockListMyPracticeAttempts: vi.fn(),
  mockListPublishedPracticeItemCountsByTopic: vi.fn(),
  mockListMyOpenWeakTopicFlags: vi.fn(),
  mockToggleRoadmapMilestoneAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: mockRefresh,
  }),
  usePathname: () => "/roadmap",
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/modules/onboarding/goal", () => ({
  getActiveTargetGoal: mockGetActiveTargetGoal,
}));

vi.mock("@/modules/practice", () => ({
  listMyPracticeAttempts: mockListMyPracticeAttempts,
  listPublishedPracticeItemCountsByTopic:
    mockListPublishedPracticeItemCountsByTopic,
}));

vi.mock("@/modules/roadmap", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/roadmap/progress")
  >("@/modules/roadmap/progress");
  return {
    ...actual,
    ensureMyRoadmap: mockEnsureMyRoadmap,
    listMyOpenWeakTopicFlags: mockListMyOpenWeakTopicFlags,
  };
});

vi.mock("@/modules/roadmap/actions", () => ({
  toggleRoadmapMilestoneAction: mockToggleRoadmapMilestoneAction,
}));

import RoadmapPage from "@/app/(app)/roadmap/page";

const ACTIVE_GOAL = {
  id: "goal-1",
  student_id: "u1",
  role_track: "swe_tech" as const,
  target_tier: "faang_big_tech" as const,
  target_companies: "Google",
  target_date: "2027-06-15",
  status: "active" as const,
  created_at: "2026-12-16T00:00:00Z",
  updated_at: "2026-12-16T00:00:00Z",
};

const BASE_ROADMAP: RoadmapWithItems = {
  roadmap: {
    id: "rm-1",
    student_id: "u1",
    target_goal_id: "goal-1",
    generation_mode: "diagnostic",
    generated_at: "2026-12-17T00:00:00Z",
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  },
  items: [
    {
      id: "11111111-1111-1111-1111-111111111111",
      roadmap_id: "rm-1",
      student_id: "u1",
      topic_module_id: "core-cs-os",
      position: 1,
      status: "available",
      priority_source: "mock_weak",
      created_at: "2026-12-17T00:00:00Z",
      updated_at: "2026-12-17T00:00:00Z",
      topic: {
        id: "core-cs-os",
        category: "core_cs",
        title: "Operating Systems",
        description: "Processes, scheduling, and deadlocks.",
        sort_order: 200,
        estimated_minutes: 60,
        status: "published",
        archived_at: null,
        source: "PrepFlow Original",
        license: "CC-BY-4.0",
        created_at: "2026-12-15T00:00:00Z",
        updated_at: "2026-12-15T00:00:00Z",
      },
    },
    {
      id: "22222222-2222-2222-2222-222222222222",
      roadmap_id: "rm-1",
      student_id: "u1",
      topic_module_id: "dsa-arrays-hashing",
      position: 2,
      status: "mastered",
      priority_source: "diagnostic",
      created_at: "2026-12-17T00:00:00Z",
      updated_at: "2026-12-17T00:00:00Z",
      topic: {
        id: "dsa-arrays-hashing",
        category: "dsa",
        title: "Arrays & Hashing",
        description: "Prefix sums and hash maps.",
        sort_order: 20,
        estimated_minutes: 90,
        status: "published",
        archived_at: null,
        source: "PrepFlow Original",
        license: "CC-BY-4.0",
        created_at: "2026-12-15T00:00:00Z",
        updated_at: "2026-12-15T00:00:00Z",
      },
    },
    {
      id: "33333333-3333-3333-3333-333333333333",
      roadmap_id: "rm-1",
      student_id: "u1",
      topic_module_id: "dsa-graphs",
      position: 3,
      status: "locked",
      priority_source: "default",
      created_at: "2026-12-17T00:00:00Z",
      updated_at: "2026-12-17T00:00:00Z",
      topic: {
        id: "dsa-graphs",
        category: "dsa",
        title: "Graphs & Shortest Paths",
        description: "BFS, DFS, and Dijkstra.",
        sort_order: 100,
        estimated_minutes: 105,
        status: "published",
        archived_at: null,
        source: "PrepFlow Original",
        license: "CC-BY-4.0",
        created_at: "2026-12-15T00:00:00Z",
        updated_at: "2026-12-15T00:00:00Z",
      },
    },
  ],
};

describe("RoadmapPage and RoadmapView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStudentOrRedirect.mockResolvedValue({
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
    mockGetActiveTargetGoal.mockResolvedValue({ ok: true, data: ACTIVE_GOAL });
    mockEnsureMyRoadmap.mockResolvedValue({ ok: true, data: BASE_ROADMAP });
    mockListMyPracticeAttempts.mockResolvedValue({ ok: true, data: [] });
    mockListPublishedPracticeItemCountsByTopic.mockResolvedValue({
      ok: true,
      data: {
        "core-cs-os": 2,
        "dsa-arrays-hashing": 3,
      },
    });
    mockListMyOpenWeakTopicFlags.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "flag-1",
          student_id: "u1",
          topic_module_id: "core-cs-os",
          source_mock_attempt_id: null,
          flagged_at: "2026-12-21T00:00:00Z",
          resolved_at: null,
          created_at: "2026-12-21T00:00:00Z",
          updated_at: "2026-12-21T00:00:00Z",
        },
      ] satisfies WeakTopicFlagRecord[],
    });
  });

  test("renders Empty state when student has no active goal or active goal without roadmap", async () => {
    mockGetActiveTargetGoal.mockResolvedValueOnce({ ok: true, data: null });

    const first = render(await RoadmapPage());

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/roadmap");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Roadmap"
    );
    expect(screen.getByText("Set a target goal first")).toBeDefined();
    expect(screen.getByText(/Appears after your diagnostic\./)).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Go to Today" }).getAttribute("href")
    ).toBe("/workspace");
    first.unmount();

    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: true,
      data: ACTIVE_GOAL,
    });
    mockEnsureMyRoadmap.mockResolvedValueOnce({ ok: true, data: null });

    render(await RoadmapPage());

    expect(screen.getByText("No roadmap yet")).toBeDefined();
    expect(screen.getByText("Appears after your diagnostic.")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Go to Today" }).getAttribute("href")
    ).toBe("/workspace");
  });

  test("renders WorkspaceLoadErrorAlert when loading goal, roadmap, attempts, item counts, or open flags fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockGetActiveTargetGoal.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Goal unavailable.",
      },
    });
    const goalErrRender = render(await RoadmapPage());
    expect(screen.getByText("Roadmap unavailable")).toBeDefined();
    expect(screen.getByText("Goal unavailable.")).toBeDefined();
    goalErrRender.unmount();

    mockEnsureMyRoadmap.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Roadmap temporarily unavailable.",
      },
    });

    const roadmapErrRender = render(await RoadmapPage());
    expect(screen.getByText("Roadmap unavailable")).toBeDefined();
    expect(screen.getByText("Roadmap temporarily unavailable.")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    roadmapErrRender.unmount();

    mockListMyPracticeAttempts.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Attempts unavailable.",
      },
    });
    const attemptsErrRender = render(await RoadmapPage());
    expect(screen.getByText("Attempts unavailable.")).toBeDefined();
    attemptsErrRender.unmount();

    mockListPublishedPracticeItemCountsByTopic.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Item counts unavailable.",
      },
    });
    const countsErrRender = render(await RoadmapPage());
    expect(screen.getByText("Item counts unavailable.")).toBeDefined();
    countsErrRender.unmount();

    mockListMyOpenWeakTopicFlags.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Recovery flags unavailable.",
      },
    });
    render(await RoadmapPage());
    expect(screen.getByText("Recovery flags unavailable.")).toBeDefined();
    errSpy.mockRestore();
  });

  test("renders overall mastery, Needs recovery callout, Accordion details, and commits master/unmaster toggles only after server confirmation (INV-1)", async () => {
    mockListMyPracticeAttempts.mockResolvedValueOnce({
      ok: true,
      data: [
        {
          id: "att-1",
          student_id: "u1",
          practice_item_id: "os-item-1",
          topic_module_id: "core-cs-os",
          source: "practice",
          format: "mcq",
          difficulty: "medium",
          selected_option_id: "a",
          is_correct: true,
          is_scored: true,
          is_self_reported: false,
          timezone: "Asia/Kolkata",
          idempotency_key: "k1",
          batch_idempotency_key: null,
          attempted_at: "2026-12-20T00:00:00Z",
          created_at: "2026-12-20T00:00:00Z",
        },
      ],
    });

    render(await RoadmapPage());

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Roadmap"
    );
    expect(screen.getByText("Diagnostic calibrated")).toBeDefined();
    expect(screen.getByText("1 of 3 mastered")).toBeDefined();
    expect(screen.getByText("33%")).toBeDefined();
    expect(screen.getByText("Recovery focus at the top of your queue")).toBeDefined();
    expect(screen.getByText("Needs recovery")).toBeDefined();
    expect(screen.getByText("50%")).toBeDefined();
    expect(screen.getByText("100%")).toBeDefined();

    // Locked item checkbox is disabled.
    const lockedCheckbox = screen.getByRole("checkbox", {
      name: "Mark Graphs & Shortest Paths as mastered",
    });
    expect((lockedCheckbox as HTMLButtonElement).disabled).toBe(true);

    // Expanding accordion shows topic description and metadata without div inside trigger.
    const osTrigger = screen.getByRole("button", { name: /Operating Systems/i });
    expect(osTrigger.querySelector("div")).toBeNull();
    fireEvent.click(osTrigger);
    expect(
      screen.getByText("Processes, scheduling, and deadlocks.")
    ).toBeDefined();
    expect(screen.getByText("Est. 60 min")).toBeDefined();
    expect(screen.getByText("1 of 2 items solved")).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Practice this topic" })
        .getAttribute("href")
    ).toBe("/practice?topic=core-cs-os");

    // Error on toggle preserves committed state (INV-1) and shows inline destructive Alert.
    mockToggleRoadmapMilestoneAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Could not save milestone right now.",
      },
    });

    const osCheckbox = screen.getByRole("checkbox", {
      name: "Mark Operating Systems as mastered",
    });
    expect(osCheckbox.getAttribute("data-state")).toBe("unchecked");

    fireEvent.click(osCheckbox);

    await waitFor(() => {
      expect(
        screen.getByText("Could not save milestone right now.")
      ).toBeDefined();
    });
    expect(osCheckbox.getAttribute("data-state")).toBe("unchecked");
    expect(screen.getByText("1 of 3 mastered")).toBeDefined();

    // Successful toggle commits mastered state, clears Needs recovery even for mock_weak item, and updates overall mastery.
    mockToggleRoadmapMilestoneAction.mockResolvedValueOnce({
      ok: true,
      data: {
        ...BASE_ROADMAP.items[0]!,
        status: "mastered",
        updated_at: "2026-12-21T01:00:00Z",
      },
    });

    fireEvent.click(osCheckbox);

    await waitFor(() => {
      expect(screen.getByText("2 of 3 mastered")).toBeDefined();
    });
    expect(screen.getByText("67%")).toBeDefined();
    expect(screen.queryByText("Needs recovery")).toBeNull();
    expect(
      screen.queryByText("Recovery focus at the top of your queue")
    ).toBeNull();
    expect(mockRefresh).toHaveBeenCalledTimes(1);

    // Unmastering a mastered item sends mastered: false and reverts it to available.
    const arraysCheckbox = screen.getByRole("checkbox", {
      name: "Mark Arrays & Hashing as available",
    });
    expect(arraysCheckbox.getAttribute("data-state")).toBe("checked");

    mockToggleRoadmapMilestoneAction.mockResolvedValueOnce({
      ok: true,
      data: {
        ...BASE_ROADMAP.items[1]!,
        status: "available",
        updated_at: "2026-12-21T02:00:00Z",
      },
    });

    fireEvent.click(arraysCheckbox);

    await waitFor(() => {
      expect(mockToggleRoadmapMilestoneAction).toHaveBeenLastCalledWith({
        roadmapItemId: BASE_ROADMAP.items[1]!.id,
        mastered: false,
      });
    });
    await waitFor(() => {
      expect(screen.getByText("1 of 3 mastered")).toBeDefined();
    });
    expect(arraysCheckbox.getAttribute("data-state")).toBe("unchecked");
    expect(mockRefresh).toHaveBeenCalledTimes(2);
  });
});
