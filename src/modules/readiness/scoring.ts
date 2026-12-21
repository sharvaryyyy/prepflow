import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  requireStudent,
  type ActionResult,
  type StudentStatus,
} from "@/modules/onboarding";
import { listMyPracticeAttempts } from "@/modules/practice/attempts";
import type {
  PracticeAttemptRecord,
  PracticeDifficulty,
} from "@/modules/practice/types";
import { listTopicModules } from "@/modules/roadmap";
import type {
  ReadinessComputationResult,
  ReadinessScoreRecord,
  ReadinessSnapshotRecord,
  ReadinessSnapshotSource,
  TopicReadinessBreakdown,
} from "./types";

export const DIFFICULTY_WEIGHTS: Record<PracticeDifficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

export const MIN_CALIBRATED_ATTEMPTS = 5;
export const READINESS_WINDOW_DAYS = 30;
export const STALE_IDLE_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export const READINESS_SCORE_SELECT_COLUMNS =
  "id, student_id, score, state, scored_attempts_count, topic_modules_count, topic_breakdown, computed_at, created_at, updated_at";

export const READINESS_SNAPSHOT_SELECT_COLUMNS =
  "id, readiness_score_id, student_id, score, state, scored_attempts_count, topic_modules_count, source, idempotency_key, recorded_at, created_at";

export function normalizeReadinessScoreRow(
  row: ReadinessScoreRecord
): ReadinessScoreRecord {
  return {
    ...row,
    score: row.score === null || row.score === undefined ? null : Number(row.score),
    scored_attempts_count: Number(row.scored_attempts_count),
    topic_modules_count: Number(row.topic_modules_count),
    topic_breakdown:
      row.topic_breakdown && typeof row.topic_breakdown === "object"
        ? row.topic_breakdown
        : {},
  };
}

export function normalizeReadinessSnapshotRow(
  row: ReadinessSnapshotRecord
): ReadinessSnapshotRecord {
  return {
    ...row,
    score: row.score === null || row.score === undefined ? null : Number(row.score),
    scored_attempts_count: Number(row.scored_attempts_count),
    topic_modules_count: Number(row.topic_modules_count),
  };
}

/**
 * Pure `AD-9` ReadinessScore computation over the last 30 days of scored attempts
 * averaged across all published canonical `TopicModule`s (unattempted = 0, scaled 0–100).
 * Keeps `uncalibrated` (`score = null`) when fewer than 5 scored attempts exist.
 * Self-ratings (`skill_profile_entries`) never feed this math (`AD-3`, `AD-9`).
 */
export function calculateReadinessScore(input: {
  attempts: ReadonlyArray<
    Pick<
      PracticeAttemptRecord,
      | "topic_module_id"
      | "difficulty"
      | "is_correct"
      | "is_scored"
      | "is_self_reported"
      | "attempted_at"
    >
  >;
  publishedTopicModuleIds: ReadonlyArray<string>;
  studentStatus?: StudentStatus;
  now?: Date;
}): ReadinessComputationResult {
  const now = input.now ?? new Date();
  const cutoff30dMs = now.getTime() - READINESS_WINDOW_DAYS * DAY_MS;
  const cutoff14dMs = now.getTime() - STALE_IDLE_DAYS * DAY_MS;

  const uniqueTopicIds = [...new Set(input.publishedTopicModuleIds)];
  const publishedTopicSet = new Set(uniqueTopicIds);
  const topicModulesCount = uniqueTopicIds.length;

  const recentScoredAttempts = input.attempts.filter((attempt) => {
    if (
      !attempt.is_scored ||
      attempt.is_correct === null ||
      !publishedTopicSet.has(attempt.topic_module_id)
    ) {
      return false;
    }
    const attemptedMs = Date.parse(attempt.attempted_at);
    return Number.isFinite(attemptedMs) && attemptedMs >= cutoff30dMs;
  });

  const scoredAttemptsCount = recentScoredAttempts.length;

  if (topicModulesCount === 0 || scoredAttemptsCount < MIN_CALIBRATED_ATTEMPTS) {
    return {
      score: null,
      state: "uncalibrated",
      scoredAttemptsCount,
      topicModulesCount: topicModulesCount > 0 ? topicModulesCount : 19,
      topicBreakdown: {},
    };
  }

  const topicBuckets = new Map<
    string,
    { earnedWeight: number; totalWeight: number; attemptsCount: number }
  >();
  for (const topicId of uniqueTopicIds) {
    topicBuckets.set(topicId, {
      earnedWeight: 0,
      totalWeight: 0,
      attemptsCount: 0,
    });
  }

  let latestAttemptMs = -Infinity;

  for (const attempt of recentScoredAttempts) {
    const attemptedMs = Date.parse(attempt.attempted_at);
    if (attemptedMs > latestAttemptMs) {
      latestAttemptMs = attemptedMs;
    }

    const bucket = topicBuckets.get(attempt.topic_module_id)!;
    const baseWeight = DIFFICULTY_WEIGHTS[attempt.difficulty] ?? 1;
    const weight = attempt.is_self_reported ? baseWeight * 0.5 : baseWeight;
    bucket.totalWeight += weight;
    if (attempt.is_correct) {
      bucket.earnedWeight += weight;
    }
    bucket.attemptsCount += 1;
  }

  const topicBreakdown: Record<string, TopicReadinessBreakdown> = {};
  let sumTopicScores = 0;

  for (const topicId of uniqueTopicIds) {
    const bucket = topicBuckets.get(topicId)!;
    const topicScore =
      bucket.totalWeight > 0 ? bucket.earnedWeight / bucket.totalWeight : 0;
    sumTopicScores += topicScore;

    topicBreakdown[topicId] = {
      topicModuleId: topicId,
      score: Math.round(topicScore * 10000) / 10000,
      earnedWeight: bucket.earnedWeight,
      totalWeight: bucket.totalWeight,
      attemptsCount: bucket.attemptsCount,
    };
  }

  const mean = sumTopicScores / topicModulesCount;
  const scaled = Math.min(100, Math.max(0, Math.round(mean * 10000) / 100));

  const isStale =
    input.studentStatus === "paused" ||
    !Number.isFinite(latestAttemptMs) ||
    latestAttemptMs < cutoff14dMs;

  return {
    score: scaled,
    state: isStale ? "stale" : "current",
    scoredAttemptsCount,
    topicModulesCount,
    topicBreakdown,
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

type CommitReadinessRpcPayload = {
  readiness_score?: ReadinessScoreRecord | null;
  snapshot?: ReadinessSnapshotRecord | null;
};

/**
 * Recomputes and atomically persists the authenticated student's `ReadinessScore` and
 * idempotent `ReadinessSnapshot` via `commit_readiness_update` (`AD-3`, `AD-8`, `AD-9`).
 */
export async function recomputeMyReadinessScore(input: {
  source: ReadinessSnapshotSource;
  idempotencyKey?: string;
}): Promise<
  ActionResult<{
    readinessScore: ReadinessScoreRecord;
    snapshot: ReadinessSnapshotRecord;
  }>
> {
  const authResult = await requireStudent();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const { student } = authResult.data;
  const trimmedKey =
    typeof input.idempotencyKey === "string" &&
    input.idempotencyKey.trim().length > 0
      ? input.idempotencyKey.trim()
      : null;

  const admin = createAdminClient();

  try {
    if (trimmedKey) {
      const { data: existingSnapshot, error: snapshotLookupError } = await admin
        .from("readiness_snapshots")
        .select(READINESS_SNAPSHOT_SELECT_COLUMNS)
        .eq("student_id", student.id)
        .eq("idempotency_key", trimmedKey)
        .maybeSingle();

      if (snapshotLookupError) {
        console.error(
          "recomputeMyReadinessScore snapshot lookup failed:",
          snapshotLookupError
        );
        return saveFailedError();
      }

      if (existingSnapshot) {
        const { data: existingScore, error: scoreLookupError } = await admin
          .from("readiness_scores")
          .select(READINESS_SCORE_SELECT_COLUMNS)
          .eq("student_id", student.id)
          .maybeSingle();

        if (scoreLookupError || !existingScore) {
          console.error(
            "recomputeMyReadinessScore score lookup failed:",
            scoreLookupError
          );
          return saveFailedError();
        }

        return {
          ok: true,
          data: {
            readinessScore: normalizeReadinessScoreRow(
              existingScore as ReadinessScoreRecord
            ),
            snapshot: normalizeReadinessSnapshotRow(
              existingSnapshot as ReadinessSnapshotRecord
            ),
          },
        };
      }
    }

    const now = new Date();
    const cutoff30dIso = new Date(
      now.getTime() - READINESS_WINDOW_DAYS * DAY_MS
    ).toISOString();

    const [modulesResult, attemptsResult] = await Promise.all([
      listTopicModules(),
      listMyPracticeAttempts({ sinceIso: cutoff30dIso, isScored: true }),
    ]);

    if (!modulesResult.ok) {
      return { ok: false, error: modulesResult.error };
    }
    if (!attemptsResult.ok) {
      return { ok: false, error: attemptsResult.error };
    }

    const computed = calculateReadinessScore({
      attempts: attemptsResult.data,
      publishedTopicModuleIds: modulesResult.data.map((mod) => mod.id),
      studentStatus: student.status,
      now,
    });

    const nowIso = now.toISOString();

    const { data: rpcData, error: rpcError } = await admin.rpc(
      "commit_readiness_update",
      {
        p_student_id: student.id,
        p_score: computed.score,
        p_state: computed.state,
        p_scored_attempts_count: computed.scoredAttemptsCount,
        p_topic_modules_count: computed.topicModulesCount,
        p_topic_breakdown: computed.topicBreakdown,
        p_source: input.source,
        p_idempotency_key: trimmedKey,
        p_computed_at: nowIso,
      }
    );

    const payload = rpcData as CommitReadinessRpcPayload | null;
    if (rpcError || !payload?.readiness_score || !payload?.snapshot) {
      console.error("recomputeMyReadinessScore rpc failed:", rpcError);
      return saveFailedError();
    }

    return {
      ok: true,
      data: {
        readinessScore: normalizeReadinessScoreRow(payload.readiness_score),
        snapshot: normalizeReadinessSnapshotRow(payload.snapshot),
      },
    };
  } catch (error) {
    console.error("recomputeMyReadinessScore threw:", error);
    return saveFailedError();
  }
}
