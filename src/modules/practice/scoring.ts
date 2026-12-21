import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  AUTH_MESSAGES,
  getActiveTargetGoal,
  normalizeTimezone,
  requireStudent,
  type ActionResult,
} from "@/modules/onboarding";
import {
  calculateReadinessScore,
  normalizeReadinessScoreRow,
  READINESS_WINDOW_DAYS,
} from "@/modules/readiness/scoring";
import type { ReadinessScoreRecord } from "@/modules/readiness/types";
import { listTopicModules } from "@/modules/roadmap";
import {
  listMyPracticeAttempts,
  PRACTICE_ATTEMPT_SELECT_COLUMNS,
} from "./attempts";
import { listDiagnosticPracticeItems } from "./queries";
import type {
  CompletedDiagnosticSummary,
  DiagnosticAnswerInput,
  DiagnosticItemFeedback,
  DiagnosticSubmissionResult,
  PracticeAttemptRecord,
  PracticeDifficulty,
  PracticeItem,
  PracticeMcqOption,
} from "./types";

export const MAX_IDEMPOTENCY_KEY_LENGTH = 64;
const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_GOAL_REQUIRED_MESSAGE =
  "Set your target role and date before starting the diagnostic.";

type AnswerKeyRow = {
  practice_item_id: string;
  correct_option_id: string | null;
  explanation: string;
};

type PracticeItemSnapshotRow = {
  id: string;
  topic_module_id: string;
  title: string;
  difficulty: PracticeDifficulty;
  diagnostic_order: number | null;
  options: PracticeMcqOption[] | null;
};

type CommitDiagnosticRpcPayload = {
  already_committed?: boolean;
  attempts?: PracticeAttemptRecord[] | null;
  readiness_score?: ReadinessScoreRecord | null;
};

function validationError<T>(
  message: string,
  fieldErrors?: Record<string, string>
): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
    },
  };
}

function saveFailedError<T>(): ActionResult<T> {
  return {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: "Couldn't save. Check your connection and try again.",
    },
  };
}

function findOptionText(
  options: PracticeMcqOption[] | null | undefined,
  optionId: string
): string {
  if (!Array.isArray(options)) return optionId;
  const match = options.find((opt) => opt.id === optionId);
  return match?.text ?? optionId;
}

function buildFeedbackList(
  attempts: PracticeAttemptRecord[],
  itemMap: Map<string, PracticeItemSnapshotRow>,
  keyMap: Map<string, AnswerKeyRow>
): DiagnosticItemFeedback[] {
  const feedback: DiagnosticItemFeedback[] = [];

  for (const attempt of attempts) {
    const item = itemMap.get(attempt.practice_item_id);
    const key = keyMap.get(attempt.practice_item_id);
    const selectedOptionId = attempt.selected_option_id ?? "";
    const correctOptionId = key?.correct_option_id ?? "";

    feedback.push({
      practiceItemId: attempt.practice_item_id,
      topicModuleId: attempt.topic_module_id,
      title: item?.title ?? attempt.practice_item_id,
      difficulty: attempt.difficulty,
      diagnosticOrder: item?.diagnostic_order ?? null,
      selectedOptionId,
      selectedOptionText: findOptionText(item?.options, selectedOptionId),
      correctOptionId,
      correctOptionText: findOptionText(item?.options, correctOptionId),
      isCorrect: Boolean(attempt.is_correct),
      explanation: key?.explanation ?? "",
    });
  }

  return feedback.sort(
    (a, b) =>
      (a.diagnosticOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.diagnosticOrder ?? Number.MAX_SAFE_INTEGER) ||
      (a.practiceItemId < b.practiceItemId
        ? -1
        : a.practiceItemId > b.practiceItemId
          ? 1
          : 0)
  );
}

async function fetchAnswerKeysForItems(
  itemIds: string[]
): Promise<Map<string, AnswerKeyRow> | null> {
  if (itemIds.length === 0) return new Map();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("practice_item_answer_keys")
    .select("practice_item_id, correct_option_id, explanation")
    .in("practice_item_id", itemIds);

  if (error || !Array.isArray(data)) {
    console.error("fetchAnswerKeysForItems failed:", error);
    return null;
  }

  const map = new Map<string, AnswerKeyRow>();
  for (const row of data as AnswerKeyRow[]) {
    map.set(row.practice_item_id, row);
  }
  return map;
}

async function validateDiagnosticSubmissionPayload(input: {
  answers: DiagnosticAnswerInput[];
  idempotencyKey: string;
}): Promise<
  ActionResult<{
    trimmedKey: string;
    diagnosticItems: PracticeItem[];
    diagnosticItemMap: Map<string, PracticeItem>;
    answersByItemId: Map<string, string>;
  }>
> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return validationError("Answer every diagnostic question before submitting.");
  }

  const trimmedKey =
    typeof input.idempotencyKey === "string" ? input.idempotencyKey.trim() : "";
  if (!trimmedKey || trimmedKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    return validationError("A valid submission key is required.");
  }

  if (!Array.isArray(input.answers) || input.answers.length === 0) {
    return validationError("Answer every diagnostic question before submitting.");
  }

  const itemsResult = await listDiagnosticPracticeItems();
  if (!itemsResult.ok) {
    return { ok: false, error: itemsResult.error };
  }

  const diagnosticItems = itemsResult.data;
  if (diagnosticItems.length === 0) {
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }

  const diagnosticItemMap = new Map<string, PracticeItem>(
    diagnosticItems.map((item) => [item.id, item])
  );
  const answersByItemId = new Map<string, string>();

  for (const entry of input.answers) {
    if (!entry || typeof entry !== "object") {
      return validationError("Each diagnostic answer must be a valid selection.");
    }
    const practiceItemId =
      typeof entry.practiceItemId === "string" ? entry.practiceItemId.trim() : "";
    const selectedOptionId =
      typeof entry.selectedOptionId === "string"
        ? entry.selectedOptionId.trim()
        : "";

    if (!practiceItemId || !selectedOptionId) {
      return validationError("Answer every diagnostic question before submitting.");
    }

    const item = diagnosticItemMap.get(practiceItemId);
    if (!item) {
      return validationError("One or more diagnostic questions are invalid.");
    }

    if (answersByItemId.has(practiceItemId)) {
      return validationError("Duplicate diagnostic answers are not allowed.");
    }

    const validOption =
      Array.isArray(item.options) &&
      item.options.some((option) => option.id === selectedOptionId);
    if (!validOption) {
      return validationError(`Choose a valid option for "${item.title}".`, {
        [practiceItemId]: "Choose a valid option.",
      });
    }

    answersByItemId.set(practiceItemId, selectedOptionId);
  }

  const missingIds = diagnosticItems
    .filter((item) => !answersByItemId.has(item.id))
    .map((item) => item.id);

  if (missingIds.length > 0) {
    const fieldErrors: Record<string, string> = {};
    for (const id of missingIds) {
      fieldErrors[id] = "Choose an answer before submitting.";
    }
    return validationError(
      `Answer all ${diagnosticItems.length} questions before submitting.`,
      fieldErrors
    );
  }

  return {
    ok: true,
    data: {
      trimmedKey,
      diagnosticItems,
      diagnosticItemMap,
      answersByItemId,
    },
  };
}

/**
 * Atomically verifies an active `TargetGoal`, grades diagnostic answers server-side,
 * persists `practice_attempts`, computes & commits `ReadinessScore` + `ReadinessSnapshot`,
 * and transitions `students.status` `'onboarding' -> 'active'` in one Postgres transaction.
 */
export async function submitDiagnosticWithReadiness(input: {
  answers: DiagnosticAnswerInput[];
  idempotencyKey: string;
}): Promise<
  ActionResult<
    DiagnosticSubmissionResult & {
      readiness: ReadinessScoreRecord;
    }
  >
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const goalResult = await getActiveTargetGoal();
  if (!goalResult.ok) {
    return { ok: false, error: goalResult.error };
  }
  if (!goalResult.data) {
    return validationError(ACTIVE_GOAL_REQUIRED_MESSAGE);
  }

  const validated = await validateDiagnosticSubmissionPayload(input);
  if (!validated.ok) {
    return validated;
  }

  const { trimmedKey, diagnosticItems, diagnosticItemMap, answersByItemId } =
    validated.data;
  const { student } = authResult.data;

  try {
    const now = new Date();
    const nowIso = now.toISOString();
    const cutoff30dIso = new Date(
      now.getTime() - READINESS_WINDOW_DAYS * DAY_MS
    ).toISOString();

    const [keyMap, modulesResult, recentAttemptsResult] = await Promise.all([
      fetchAnswerKeysForItems(diagnosticItems.map((item) => item.id)),
      listTopicModules(),
      listMyPracticeAttempts({ sinceIso: cutoff30dIso, isScored: true }),
    ]);

    if (!keyMap) {
      return saveFailedError();
    }
    if (!modulesResult.ok) {
      return { ok: false, error: modulesResult.error };
    }
    if (!recentAttemptsResult.ok) {
      return { ok: false, error: recentAttemptsResult.error };
    }

    for (const item of diagnosticItems) {
      const key = keyMap.get(item.id);
      if (!key || !key.correct_option_id) {
        console.error(
          `Missing correct_option_id answer key for diagnostic item "${item.id}".`
        );
        return saveFailedError();
      }
    }

    const studentTimezone = normalizeTimezone(student.timezone);
    const attemptPayloads = diagnosticItems.map((item) => {
      const selectedOptionId = answersByItemId.get(item.id)!;
      const key = keyMap.get(item.id)!;
      return {
        practice_item_id: item.id,
        topic_module_id: item.topic_module_id,
        format: item.format,
        difficulty: item.difficulty,
        selected_option_id: selectedOptionId,
        is_correct: key.correct_option_id === selectedOptionId,
        timezone: studentTimezone,
        attempted_at: nowIso,
      };
    });

    const nonDiagnosticRecent = recentAttemptsResult.data.filter(
      (attempt) => attempt.source !== "diagnostic"
    );
    const projectedAttempts = [
      ...nonDiagnosticRecent,
      ...attemptPayloads.map((payload) => ({
        topic_module_id: payload.topic_module_id,
        difficulty: payload.difficulty,
        is_correct: payload.is_correct,
        is_scored: true,
        is_self_reported: false,
        attempted_at: payload.attempted_at,
      })),
    ];

    const computed = calculateReadinessScore({
      attempts: projectedAttempts,
      publishedTopicModuleIds: modulesResult.data.map((mod) => mod.id),
      studentStatus: student.status === "onboarding" ? "active" : student.status,
      now,
    });

    const admin = createAdminClient();
    const { data: rpcData, error: rpcError } = await admin.rpc(
      "commit_diagnostic_submission",
      {
        p_student_id: student.id,
        p_idempotency_key: trimmedKey,
        p_attempts: attemptPayloads,
        p_score: computed.score,
        p_state: computed.state,
        p_scored_attempts_count: computed.scoredAttemptsCount,
        p_topic_modules_count: computed.topicModulesCount,
        p_topic_breakdown: computed.topicBreakdown,
        p_computed_at: nowIso,
      }
    );

    if (rpcError) {
      if (rpcError.code === "22023") {
        const lower = (rpcError.message ?? "").toLowerCase();
        if (lower.includes("active target goal")) {
          return validationError(ACTIVE_GOAL_REQUIRED_MESSAGE);
        }
        if (lower.includes("already completed")) {
          return {
            ok: false,
            error: {
              code: "DIAGNOSTIC_ALREADY_COMPLETED",
              message: "You already completed the baseline diagnostic.",
            },
          };
        }
        if (lower.includes("idempotency key")) {
          return validationError("A valid submission key is required.");
        }
      }
      console.error("submitDiagnosticWithReadiness rpc failed:", rpcError);
      return saveFailedError();
    }

    const payload = rpcData as CommitDiagnosticRpcPayload | null;
    if (
      !payload ||
      !Array.isArray(payload.attempts) ||
      !payload.readiness_score
    ) {
      console.error(
        "submitDiagnosticWithReadiness returned incomplete RPC payload:",
        rpcData
      );
      return saveFailedError();
    }

    const committedAttempts = payload.attempts;
    const feedback = buildFeedbackList(
      committedAttempts,
      diagnosticItemMap as Map<string, PracticeItemSnapshotRow>,
      keyMap
    );

    return {
      ok: true,
      data: {
        alreadyCommitted: Boolean(payload.already_committed),
        idempotencyKey: trimmedKey,
        attempts: committedAttempts,
        feedback,
        totalCount: feedback.length,
        correctCount: feedback.filter((item) => item.isCorrect).length,
        readiness: normalizeReadinessScoreRow(payload.readiness_score),
      },
    };
  } catch (error) {
    console.error("submitDiagnosticWithReadiness threw:", error);
    return saveFailedError();
  }
}

/**
 * Validates, grades server-side against `practice_item_answer_keys`, and idempotently
 * commits diagnostic `practice_attempts` stamping `students.timezone` (`AD-8`, `AD-13`).
 */
export async function submitDiagnosticAttempts(input: {
  answers: DiagnosticAnswerInput[];
  idempotencyKey: string;
}): Promise<ActionResult<DiagnosticSubmissionResult>> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const validated = await validateDiagnosticSubmissionPayload(input);
  if (!validated.ok) {
    return validated;
  }

  const { trimmedKey, diagnosticItems, diagnosticItemMap, answersByItemId } =
    validated.data;
  const { student } = authResult.data;
  const admin = createAdminClient();

  try {
    const { data: existingData, error: existingError } = await admin
      .from("practice_attempts")
      .select(PRACTICE_ATTEMPT_SELECT_COLUMNS)
      .eq("student_id", student.id)
      .eq("source", "diagnostic");

    if (existingError) {
      console.error(
        "submitDiagnosticAttempts existing check failed:",
        existingError
      );
      return saveFailedError();
    }

    const existingAttempts =
      (existingData as PracticeAttemptRecord[] | null) ?? [];
    if (existingAttempts.length > 0) {
      const matchesSameBatch =
        existingAttempts.length === diagnosticItems.length &&
        existingAttempts.every(
          (attempt) => attempt.batch_idempotency_key === trimmedKey
        );

      if (!matchesSameBatch) {
        return {
          ok: false,
          error: {
            code: "DIAGNOSTIC_ALREADY_COMPLETED",
            message: "You already completed the baseline diagnostic.",
          },
        };
      }

      const keyMap = await fetchAnswerKeysForItems(
        existingAttempts.map((attempt) => attempt.practice_item_id)
      );
      if (!keyMap) {
        return saveFailedError();
      }

      const feedback = buildFeedbackList(
        existingAttempts,
        diagnosticItemMap as Map<string, PracticeItemSnapshotRow>,
        keyMap
      );

      return {
        ok: true,
        data: {
          alreadyCommitted: true,
          idempotencyKey: trimmedKey,
          attempts: existingAttempts,
          feedback,
          totalCount: feedback.length,
          correctCount: feedback.filter((item) => item.isCorrect).length,
        },
      };
    }

    const keyMap = await fetchAnswerKeysForItems(
      diagnosticItems.map((item) => item.id)
    );
    if (!keyMap) {
      return saveFailedError();
    }

    for (const item of diagnosticItems) {
      const key = keyMap.get(item.id);
      if (!key || !key.correct_option_id) {
        console.error(
          `Missing correct_option_id answer key for diagnostic item "${item.id}".`
        );
        return saveFailedError();
      }
    }

    const studentTimezone = normalizeTimezone(student.timezone);
    const attemptedAtIso = new Date().toISOString();

    const insertRows = diagnosticItems.map((item) => {
      const selectedOptionId = answersByItemId.get(item.id)!;
      const key = keyMap.get(item.id)!;
      return {
        student_id: student.id,
        practice_item_id: item.id,
        topic_module_id: item.topic_module_id,
        source: "diagnostic" as const,
        format: item.format,
        difficulty: item.difficulty,
        selected_option_id: selectedOptionId,
        is_correct: key.correct_option_id === selectedOptionId,
        is_scored: true,
        is_self_reported: false,
        timezone: studentTimezone,
        idempotency_key: `${trimmedKey}:${item.id}`,
        batch_idempotency_key: trimmedKey,
        attempted_at: attemptedAtIso,
      };
    });

    const { data: insertedData, error: insertError } = await admin
      .from("practice_attempts")
      .insert(insertRows)
      .select(PRACTICE_ATTEMPT_SELECT_COLUMNS);

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: retryData, error: retryError } = await admin
          .from("practice_attempts")
          .select(PRACTICE_ATTEMPT_SELECT_COLUMNS)
          .eq("student_id", student.id)
          .eq("source", "diagnostic");

        const retryAttempts =
          (retryData as PracticeAttemptRecord[] | null) ?? [];
        if (
          !retryError &&
          retryAttempts.length === diagnosticItems.length &&
          retryAttempts.every(
            (attempt) => attempt.batch_idempotency_key === trimmedKey
          )
        ) {
          const feedback = buildFeedbackList(
            retryAttempts,
            diagnosticItemMap as Map<string, PracticeItemSnapshotRow>,
            keyMap
          );
          return {
            ok: true,
            data: {
              alreadyCommitted: true,
              idempotencyKey: trimmedKey,
              attempts: retryAttempts,
              feedback,
              totalCount: feedback.length,
              correctCount: feedback.filter((item) => item.isCorrect).length,
            },
          };
        }

        return {
          ok: false,
          error: {
            code: "DIAGNOSTIC_ALREADY_COMPLETED",
            message: "You already completed the baseline diagnostic.",
          },
        };
      }

      console.error("submitDiagnosticAttempts insert failed:", insertError);
      return saveFailedError();
    }

    const committedAttempts = (insertedData as PracticeAttemptRecord[]) ?? [];
    const feedback = buildFeedbackList(
      committedAttempts,
      diagnosticItemMap as Map<string, PracticeItemSnapshotRow>,
      keyMap
    );

    return {
      ok: true,
      data: {
        alreadyCommitted: false,
        idempotencyKey: trimmedKey,
        attempts: committedAttempts,
        feedback,
        totalCount: feedback.length,
        correctCount: feedback.filter((item) => item.isCorrect).length,
      },
    };
  } catch (error) {
    console.error("submitDiagnosticAttempts threw:", error);
    return saveFailedError();
  }
}

/**
 * Returns committed diagnostic summary (including explanations) ONLY after diagnostic
 * attempts have been persisted in Postgres (`AD-8`).
 */
export async function getCompletedDiagnosticResults(): Promise<
  ActionResult<CompletedDiagnosticSummary | null>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  try {
    const admin = createAdminClient();
    const { data: attemptRows, error: attemptError } = await admin
      .from("practice_attempts")
      .select(PRACTICE_ATTEMPT_SELECT_COLUMNS)
      .eq("student_id", authResult.data.student.id)
      .eq("source", "diagnostic");

    if (attemptError || !Array.isArray(attemptRows)) {
      console.error(
        "getCompletedDiagnosticResults attempts failed:",
        attemptError
      );
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    const attempts = attemptRows as PracticeAttemptRecord[];
    if (attempts.length === 0) {
      return { ok: true, data: null };
    }

    const itemIds = [
      ...new Set(attempts.map((attempt) => attempt.practice_item_id)),
    ];

    const { data: itemRows, error: itemError } = await admin
      .from("practice_items")
      .select("id, topic_module_id, title, difficulty, diagnostic_order, options")
      .in("id", itemIds);

    if (itemError || !Array.isArray(itemRows)) {
      console.error("getCompletedDiagnosticResults items failed:", itemError);
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    const keyMap = await fetchAnswerKeysForItems(itemIds);
    if (!keyMap) {
      return {
        ok: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        },
      };
    }

    const itemMap = new Map<string, PracticeItemSnapshotRow>();
    for (const row of itemRows as PracticeItemSnapshotRow[]) {
      itemMap.set(row.id, row);
    }

    const feedback = buildFeedbackList(attempts, itemMap, keyMap);
    return {
      ok: true,
      data: {
        attempts,
        feedback,
        totalCount: feedback.length,
        correctCount: feedback.filter((item) => item.isCorrect).length,
      },
    };
  } catch (error) {
    console.error("getCompletedDiagnosticResults threw:", error);
    return {
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      },
    };
  }
}
