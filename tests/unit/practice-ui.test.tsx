import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PracticeCatalogResult } from "@/modules/practice";

const { mockPush, mockRefresh, mockRequireStudentOrRedirect, mockListPracticeCatalog } =
  vi.hoisted(() => ({
    mockPush: vi.fn(),
    mockRefresh: vi.fn(),
    mockRequireStudentOrRedirect: vi.fn(),
    mockListPracticeCatalog: vi.fn(),
  }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: mockRefresh,
  }),
  usePathname: () => "/practice",
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudentOrRedirect: mockRequireStudentOrRedirect,
}));

vi.mock("@/modules/practice", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/practice/types")
  >("@/modules/practice/types");
  return {
    ...actual,
    listPracticeCatalog: mockListPracticeCatalog,
  };
});

import PracticePage from "@/app/(app)/practice/page";
import { PracticeCatalogView } from "@/components/practice/practice-catalog-view";

const SAMPLE_CATALOG: PracticeCatalogResult = {
  totalPublishedCount: 3,
  appliedFilters: {},
  topics: [
    {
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
    {
      id: "core-cs-os",
      category: "core_cs",
      title: "Operating Systems",
      description: "Processes and scheduling.",
      sort_order: 200,
      estimated_minutes: 60,
      status: "published",
      archived_at: null,
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
      created_at: "2026-12-15T00:00:00Z",
      updated_at: "2026-12-15T00:00:00Z",
    },
  ],
  entries: [
    {
      item: {
        id: "prac-dsa-arrays-subarray-sum-k",
        topic_module_id: "dsa-arrays-hashing",
        title: "Count Contiguous Subarrays Summing to K",
        prompt: "Count subarrays summing to k.",
        format: "coding",
        difficulty: "medium",
        is_diagnostic: false,
        diagnostic_order: null,
        estimated_seconds: 600,
        options: null,
        status: "published",
        archived_at: null,
        source: "PrepFlow Original",
        license: "CC-BY-4.0",
        created_at: "2026-12-21T00:00:00Z",
        updated_at: "2026-12-21T00:00:00Z",
      },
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
      solveStatus: "solved",
      attemptsCount: 1,
    },
    {
      item: {
        id: "prac-core-cs-os-mutex-vs-semaphore",
        topic_module_id: "core-cs-os",
        title: "Mutex Ownership vs Counting Semaphore Signaling",
        prompt: "Explain mutex vs semaphore.",
        format: "concept",
        difficulty: "easy",
        is_diagnostic: false,
        diagnostic_order: null,
        estimated_seconds: 180,
        options: null,
        status: "published",
        archived_at: null,
        source: "PrepFlow Original",
        license: "CC-BY-4.0",
        created_at: "2026-12-21T00:00:00Z",
        updated_at: "2026-12-21T00:00:00Z",
      },
      topic: {
        id: "core-cs-os",
        category: "core_cs",
        title: "Operating Systems",
        description: "Processes and scheduling.",
        sort_order: 200,
        estimated_minutes: 60,
        status: "published",
        archived_at: null,
        source: "PrepFlow Original",
        license: "CC-BY-4.0",
        created_at: "2026-12-15T00:00:00Z",
        updated_at: "2026-12-15T00:00:00Z",
      },
      solveStatus: "attempted",
      attemptsCount: 2,
    },
  ],
};

describe("PracticePage and PracticeCatalogView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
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
    mockListPracticeCatalog.mockResolvedValue({
      ok: true,
      data: SAMPLE_CATALOG,
    });
  });

  test("forwards searchParams to listPracticeCatalog and renders table rows without dead /practice/[id] links", async () => {
    render(
      await PracticePage({
        searchParams: Promise.resolve({
          topic: "dsa-arrays-hashing",
          difficulty: "medium",
          status: "solved",
        }),
      })
    );

    expect(mockRequireStudentOrRedirect).toHaveBeenCalledWith("/practice");
    expect(mockListPracticeCatalog).toHaveBeenCalledWith({
      topicModuleId: "dsa-arrays-hashing",
      difficulty: "medium",
      solveStatus: "solved",
      category: undefined,
    });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Practice"
    );
    expect(screen.getByText("Showing 2 of 3 problems")).toBeDefined();
    expect(
      screen.getByText("Count Contiguous Subarrays Summing to K")
    ).toBeDefined();
    expect(screen.getByText("Medium")).toBeDefined();
    expect(screen.getByText("Coding")).toBeDefined();
    expect(screen.getByText("10 min")).toBeDefined();
    expect(screen.getByText("Solved")).toBeDefined();
    expect(screen.getByText("Attempted")).toBeDefined();
    expect(screen.queryByRole("link")).toBeNull();
  });

  test("updates URL search params when filters change and clears filters cleanly", () => {
    render(
      <PracticeCatalogView
        catalog={{
          ...SAMPLE_CATALOG,
          appliedFilters: { topicModuleId: "dsa-arrays-hashing" },
        }}
      />
    );

    const difficultyTrigger = screen.getByRole("combobox", {
      name: "Filter by difficulty",
    });
    fireEvent.click(difficultyTrigger);
    fireEvent.click(screen.getByRole("option", { name: "Hard" }));

    expect(mockPush).toHaveBeenCalledWith(
      "/practice?topic=dsa-arrays-hashing&difficulty=hard"
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(mockPush).toHaveBeenCalledWith("/practice");
  });

  test("renders Empty state when filtered catalog has 0 matches and resets on Clear filters", () => {
    render(
      <PracticeCatalogView
        catalog={{
          ...SAMPLE_CATALOG,
          entries: [],
          appliedFilters: { difficulty: "hard", solveStatus: "solved" },
        }}
      />
    );

    expect(screen.getByText("No matching problems")).toBeDefined();
    const clearButtons = screen.getAllByRole("button", {
      name: "Clear filters",
    });
    fireEvent.click(clearButtons[clearButtons.length - 1]!);
    expect(mockPush).toHaveBeenCalledWith("/practice");
  });

  test("renders WorkspaceLoadErrorAlert when loading catalog fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockListPracticeCatalog.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Practice catalog temporarily unavailable.",
      },
    });

    render(await PracticePage({}));

    expect(screen.getByText("Practice catalog unavailable")).toBeDefined();
    expect(
      screen.getByText("Practice catalog temporarily unavailable.")
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});
