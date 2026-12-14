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
  created_at: string;
  updated_at: string;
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
