export const READINESS_STATES = ["uncalibrated", "current", "stale"] as const;
export type ReadinessState = (typeof READINESS_STATES)[number];

export const READINESS_SNAPSHOT_SOURCES = [
  "diagnostic",
  "diagnostic_skip",
  "practice",
  "mock",
  "recompute",
] as const;
export type ReadinessSnapshotSource = (typeof READINESS_SNAPSHOT_SOURCES)[number];

export type TopicReadinessBreakdown = {
  topicModuleId: string;
  score: number;
  earnedWeight: number;
  totalWeight: number;
  attemptsCount: number;
};

export type ReadinessScoreRecord = {
  id: string;
  student_id: string;
  score: number | null;
  state: ReadinessState;
  scored_attempts_count: number;
  topic_modules_count: number;
  topic_breakdown: Record<string, TopicReadinessBreakdown>;
  computed_at: string;
  created_at: string;
  updated_at: string;
};

export type ReadinessSnapshotRecord = {
  id: string;
  readiness_score_id: string;
  student_id: string;
  score: number | null;
  state: ReadinessState;
  scored_attempts_count: number;
  topic_modules_count: number;
  source: ReadinessSnapshotSource;
  idempotency_key: string | null;
  recorded_at: string;
  created_at: string;
};

export type ReadinessComputationResult = {
  score: number | null;
  state: ReadinessState;
  scoredAttemptsCount: number;
  topicModulesCount: number;
  topicBreakdown: Record<string, TopicReadinessBreakdown>;
};
