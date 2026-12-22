import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  AUTH_MESSAGES,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import {
  TOPIC_MODULE_CATEGORIES,
  listTopicModules,
  type TopicModule,
  type TopicModuleCategory,
} from "@/modules/roadmap";
import { listMyPracticeAttempts } from "./attempts";
import {
  PRACTICE_DIFFICULTIES,
  PRACTICE_SOLVE_STATUSES,
  type PracticeCatalogEntry,
  type PracticeCatalogFilters,
  type PracticeCatalogFiltersInput,
  type PracticeCatalogResult,
  type PracticeDifficulty,
  type PracticeItem,
  type PracticeMcqOption,
  type PracticeSolveStatus,
} from "./types";

const SAFE_PRACTICE_ITEM_COLUMNS =
  "id, topic_module_id, title, prompt, format, difficulty, is_diagnostic, diagnostic_order, estimated_seconds, options, status, archived_at, source, license, created_at, updated_at";

const PRACTICE_CATALOG_PAGE_SIZE = 1000;
const SLUG_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 120;

const DIFFICULTY_SORT_ORDER: Record<PracticeDifficulty, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
};

function serviceUnavailable<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: AUTH_MESSAGES.serviceUnavailable,
    },
  };
}

function notFoundError<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "NOT_FOUND",
      message: "Practice problem not found.",
    },
  };
}

function sanitizeOptions(raw: unknown): PracticeMcqOption[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .filter(
      (entry): entry is { id: string; text: string } =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as { id?: unknown }).id === "string" &&
        typeof (entry as { text?: unknown }).text === "string"
    )
    .map((entry) => ({
      id: entry.id,
      text: entry.text,
    }));
}

function toSafePracticeItem(row: PracticeItem): PracticeItem {
  return {
    id: row.id,
    topic_module_id: row.topic_module_id,
    title: row.title,
    prompt: row.prompt,
    format: row.format,
    difficulty: row.difficulty,
    is_diagnostic: row.is_diagnostic,
    diagnostic_order: row.diagnostic_order,
    estimated_seconds: row.estimated_seconds,
    options: sanitizeOptions(row.options),
    status: row.status,
    archived_at: row.archived_at,
    source: row.source,
    license: row.license,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Lists published diagnostic PracticeItems (without answer keys or solutions)
 * belonging to published TopicModules, ordered by `diagnostic_order`.
 */
export async function listDiagnosticPracticeItems(): Promise<
  ActionResult<PracticeItem[]>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const modulesResult = await listTopicModules();
  if (!modulesResult.ok) {
    return { ok: false, error: modulesResult.error };
  }

  const publishedModuleIds = new Set(modulesResult.data.map((mod) => mod.id));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_items")
    .select(SAFE_PRACTICE_ITEM_COLUMNS)
    .eq("is_diagnostic", true)
    .eq("status", "published")
    .is("archived_at", null)
    .order("diagnostic_order", { ascending: true })
    .order("id", { ascending: true });

  if (error || !Array.isArray(data)) {
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }

  const items = (data as PracticeItem[])
    .filter(
      (row) =>
        row.is_diagnostic === true &&
        row.status === "published" &&
        row.archived_at === null &&
        publishedModuleIds.has(row.topic_module_id)
    )
    .map(toSafePracticeItem)
    .sort(
      (a, b) =>
        (a.diagnostic_order ?? Number.MAX_SAFE_INTEGER) -
          (b.diagnostic_order ?? Number.MAX_SAFE_INTEGER) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );

  return {
    ok: true,
    data: items,
  };
}

function normalizeCatalogFilters(
  raw: PracticeCatalogFiltersInput | undefined,
  topicById: ReadonlyMap<string, TopicModule>
): PracticeCatalogFilters {
  if (!raw) {
    return {};
  }

  const applied: PracticeCatalogFilters = {};

  const category = typeof raw.category === "string" ? raw.category.trim() : "";
  if (TOPIC_MODULE_CATEGORIES.includes(category as TopicModuleCategory)) {
    applied.category = category as TopicModuleCategory;
  }

  const topicModuleId =
    typeof raw.topicModuleId === "string" ? raw.topicModuleId.trim() : "";
  if (topicModuleId.length > 0 && topicById.has(topicModuleId)) {
    applied.topicModuleId = topicModuleId;
    const selectedTopic = topicById.get(topicModuleId);
    if (selectedTopic && applied.category && selectedTopic.category !== applied.category) {
      delete applied.category;
    }
  }

  const difficulty =
    typeof raw.difficulty === "string" ? raw.difficulty.trim() : "";
  if (PRACTICE_DIFFICULTIES.includes(difficulty as PracticeDifficulty)) {
    applied.difficulty = difficulty as PracticeDifficulty;
  }

  const solveStatus =
    typeof raw.solveStatus === "string" ? raw.solveStatus.trim() : "";
  if (PRACTICE_SOLVE_STATUSES.includes(solveStatus as PracticeSolveStatus)) {
    applied.solveStatus = solveStatus as PracticeSolveStatus;
  }

  return applied;
}

/**
 * Lists published, non-archived, non-diagnostic PracticeItems (without answer keys)
 * enriched with the authenticated student's solve status and optional filtering.
 */
export async function listPracticeCatalog(
  filters?: PracticeCatalogFiltersInput
): Promise<ActionResult<PracticeCatalogResult>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const [modulesResult, attemptsResult] = await Promise.all([
    listTopicModules(),
    listMyPracticeAttempts(),
  ]);

  if (!modulesResult.ok) {
    return { ok: false, error: modulesResult.error };
  }
  if (!attemptsResult.ok) {
    return { ok: false, error: attemptsResult.error };
  }

  const topics = modulesResult.data;
  const topicById = new Map<string, TopicModule>();
  for (const mod of topics) {
    topicById.set(mod.id, mod);
  }

  try {
    const supabase = await createClient();
    const rawItems: PracticeItem[] = [];
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from("practice_items")
        .select(SAFE_PRACTICE_ITEM_COLUMNS)
        .eq("is_diagnostic", false)
        .eq("status", "published")
        .is("archived_at", null)
        .order("id", { ascending: true })
        .range(offset, offset + PRACTICE_CATALOG_PAGE_SIZE - 1);

      if (error || !Array.isArray(data)) {
        return serviceUnavailable();
      }

      const page = data as PracticeItem[];
      rawItems.push(...page);

      if (page.length < PRACTICE_CATALOG_PAGE_SIZE) {
        break;
      }

      offset += PRACTICE_CATALOG_PAGE_SIZE;
    }

    const attemptsByItemId = new Map<
      string,
      { count: number; hasCorrect: boolean }
    >();
    const actorStudentId = authResult.data.student.id;
    for (const attempt of attemptsResult.data) {
      if (attempt.student_id !== actorStudentId) {
        continue;
      }
      const existing = attemptsByItemId.get(attempt.practice_item_id) ?? {
        count: 0,
        hasCorrect: false,
      };
      existing.count += 1;
      if (attempt.is_scored === true && attempt.is_correct === true) {
        existing.hasCorrect = true;
      }
      attemptsByItemId.set(attempt.practice_item_id, existing);
    }

    const allEntries: PracticeCatalogEntry[] = [];
    for (const row of rawItems) {
      if (
        row.is_diagnostic !== false ||
        row.status !== "published" ||
        row.archived_at !== null
      ) {
        continue;
      }
      const topic = topicById.get(row.topic_module_id);
      if (!topic) {
        continue;
      }

      const stats = attemptsByItemId.get(row.id);
      const attemptsCount = stats?.count ?? 0;
      const solveStatus: PracticeSolveStatus = stats?.hasCorrect
        ? "solved"
        : attemptsCount > 0
          ? "attempted"
          : "unsolved";

      allEntries.push({
        item: toSafePracticeItem(row),
        topic,
        solveStatus,
        attemptsCount,
      });
    }

    const appliedFilters = normalizeCatalogFilters(filters, topicById);
    const entries = allEntries
      .filter((entry) => {
        if (
          appliedFilters.category !== undefined &&
          entry.topic.category !== appliedFilters.category
        ) {
          return false;
        }
        if (
          appliedFilters.topicModuleId !== undefined &&
          entry.item.topic_module_id !== appliedFilters.topicModuleId
        ) {
          return false;
        }
        if (
          appliedFilters.difficulty !== undefined &&
          entry.item.difficulty !== appliedFilters.difficulty
        ) {
          return false;
        }
        if (
          appliedFilters.solveStatus !== undefined &&
          entry.solveStatus !== appliedFilters.solveStatus
        ) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.topic.sort_order - b.topic.sort_order ||
          DIFFICULTY_SORT_ORDER[a.item.difficulty] -
            DIFFICULTY_SORT_ORDER[b.item.difficulty] ||
          (a.item.title < b.item.title
            ? -1
            : a.item.title > b.item.title
              ? 1
              : 0) ||
          (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0)
      );

    return {
      ok: true,
      data: {
        entries,
        topics,
        totalPublishedCount: allEntries.length,
        appliedFilters,
      },
    };
  } catch {
    return serviceUnavailable();
  }
}

/**
 * Loads a single published, non-archived PracticeItem (without answer keys)
 * belonging to a published TopicModule.
 */
export async function getPracticeItemById(
  itemId: string
): Promise<ActionResult<PracticeItem>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const trimmed = typeof itemId === "string" ? itemId.trim() : "";
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_SLUG_LENGTH ||
    !SLUG_ID_REGEX.test(trimmed)
  ) {
    return notFoundError();
  }

  const modulesResult = await listTopicModules();
  if (!modulesResult.ok) {
    return { ok: false, error: modulesResult.error };
  }
  const publishedModuleIds = new Set(modulesResult.data.map((mod) => mod.id));

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("practice_items")
      .select(SAFE_PRACTICE_ITEM_COLUMNS)
      .eq("id", trimmed)
      .eq("status", "published")
      .is("archived_at", null)
      .maybeSingle();

    if (error) {
      return serviceUnavailable();
    }

    const row = (data as PracticeItem | null) ?? null;
    if (
      !row ||
      row.status !== "published" ||
      row.archived_at !== null ||
      !publishedModuleIds.has(row.topic_module_id)
    ) {
      return notFoundError();
    }

    return {
      ok: true,
      data: toSafePracticeItem(row),
    };
  } catch {
    return serviceUnavailable();
  }
}
