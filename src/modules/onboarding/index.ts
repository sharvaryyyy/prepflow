export {
  deleteStudentAccount,
  hashStudentIdForAudit,
} from "./account-deletion";
export {
  assertStudentOwnership,
  recordAuthzDenied,
  type AssertStudentOwnershipInput,
  type RecordAuthzDeniedInput,
} from "./audit";
export { AUTH_MESSAGES, mapAuthError } from "./errors";
export {
  getActiveTargetGoal,
  getTargetGoalById,
  saveTargetGoal,
} from "./goal";
export { requireStudent, requireStudentOrRedirect } from "./require-student";
export {
  completeDiagnosticOnboarding,
  listMySkillProfileEntries,
  skipDiagnostic,
} from "./skill-profile";
export { getStudentById } from "./student-queries";
export {
  findForbiddenTelemetryPropKey,
  FORBIDDEN_TELEMETRY_PROP_KEYS,
  isValidTelemetryEventName,
  logTelemetryEvent,
} from "./telemetry";
export {
  ROLE_TRACKS,
  SKILL_PROFILE_CATEGORIES,
  SKILL_PROFILE_LEVELS,
  TARGET_TIERS,
  TELEMETRY_EVENT_NAMES,
  type ActionError,
  type ActionResult,
  type AuditEventType,
  type AuditResourceType,
  type RoleTrack,
  type SaveTargetGoalInput,
  type SkillProfileCategory,
  type SkillProfileEntryRecord,
  type SkillProfileLevel,
  type SkipDiagnosticInput,
  type StudentRecord,
  type StudentStatus,
  type SubmitDiagnosticInput,
  type TargetGoalRecord,
  type TargetGoalStatus,
  type TargetTier,
  type TelemetryEventName,
  type TelemetryEventProps,
} from "./types";
export {
  DEFAULT_TIMEZONE,
  extractDisplayName,
  formatTargetDate,
  formatWorkspaceGreeting,
  getSafeNextPath,
  getTodayInTimezone,
  getTomorrowInTimezone,
  isValidIanaTimezone,
  isValidIsoDate,
  MAX_FIRST_NAME_LENGTH,
  MAX_TARGET_COMPANIES_LENGTH,
  MAX_TIMEZONE_LENGTH,
  MIN_PASSWORD_LENGTH,
  normalizeTimezone,
  ROLE_TRACK_LABELS,
  SKILL_PROFILE_CATEGORY_LABELS,
  SKILL_PROFILE_LEVEL_LABELS,
  SKILL_PROFILE_LEVEL_OPTIONS,
  TARGET_TIER_LABELS,
  TARGET_TIER_OPTIONS,
  validateEmail,
  validateFirstName,
  validatePassword,
  validateRoleTrack,
  validateSkillProfileLevel,
  validateSkipDiagnosticInput,
  validateTargetCompanies,
  validateTargetDate,
  validateTargetGoalInput,
  validateTargetTier,
} from "./validation";
