export type ActionError = {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
};

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export type StudentStatus = "onboarding" | "active" | "paused";

export type StudentRecord = {
  id: string;
  display_name: string;
  status: StudentStatus;
  timezone: string;
  timezone_captured_at: string | null;
  created_at: string;
  updated_at: string;
};

export const ROLE_TRACKS = ["swe_tech"] as const;
export type RoleTrack = (typeof ROLE_TRACKS)[number];

export const TARGET_TIERS = [
  "faang_big_tech",
  "product_startups",
  "service_campus",
] as const;
export type TargetTier = (typeof TARGET_TIERS)[number];

export type TargetGoalStatus = "active" | "expired";

export type TargetGoalRecord = {
  id: string;
  student_id: string;
  role_track: RoleTrack;
  target_tier: TargetTier;
  target_companies: string;
  target_date: string;
  status: TargetGoalStatus;
  created_at: string;
  updated_at: string;
};

export type SaveTargetGoalInput = {
  roleTrack?: string;
  targetTier: string;
  targetCompanies?: string | null;
  targetDate: string;
  timezone?: string | null;
};

export const TELEMETRY_EVENT_NAMES = [
  "student_created",
  "onboarding_started",
  "diagnostic_started",
  "diagnostic_completed",
  "diagnostic_skipped",
  "practice_item_opened",
  "practice_attempt_completed",
  "mock_started",
  "mock_finalized",
  "weak_topic_flagged",
  "ai_question_asked",
] as const;

export type TelemetryEventName = (typeof TELEMETRY_EVENT_NAMES)[number];

export type TelemetryEventProps = Record<string, unknown>;

export type AuditEventType = "authz_denied";

export type AuditResourceType =
  | "student"
  | "target_goal"
  | "roadmap"
  | "roadmap_item"
  | "practice_attempt"
  | "mock_attempt"
  | "weak_topic_flag"
  | "readiness_score"
  | "readiness_snapshot"
  | "ai_chat";

export const SKILL_PROFILE_CATEGORIES = ["dsa", "core_cs", "aptitude"] as const;
export type SkillProfileCategory = (typeof SKILL_PROFILE_CATEGORIES)[number];

export const SKILL_PROFILE_LEVELS = [
  "beginner",
  "intermediate",
  "confident",
] as const;
export type SkillProfileLevel = (typeof SKILL_PROFILE_LEVELS)[number];

export type SkillProfileEntryRecord = {
  id: string;
  student_id: string;
  category: SkillProfileCategory;
  level: SkillProfileLevel;
  source: "diagnostic_skip";
  created_at: string;
  updated_at: string;
};

export type SkipDiagnosticInput = {
  dsa: string;
  core_cs: string;
  aptitude: string;
};

export type SubmitDiagnosticInput = {
  answers: Array<{
    practiceItemId: string;
    selectedOptionId: string;
  }>;
  idempotencyKey: string;
};
