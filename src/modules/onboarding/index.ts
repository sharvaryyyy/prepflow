export {
  assertStudentOwnership,
  recordAuthzDenied,
  type AssertStudentOwnershipInput,
  type RecordAuthzDeniedInput,
} from "./audit";
export { AUTH_MESSAGES, mapAuthError } from "./errors";
export { requireStudent, requireStudentOrRedirect } from "./require-student";
export { getStudentById } from "./student-queries";
export {
  findForbiddenTelemetryPropKey,
  FORBIDDEN_TELEMETRY_PROP_KEYS,
  isValidTelemetryEventName,
  logTelemetryEvent,
} from "./telemetry";
export {
  TELEMETRY_EVENT_NAMES,
  type ActionError,
  type ActionResult,
  type AuditEventType,
  type AuditResourceType,
  type StudentRecord,
  type StudentStatus,
  type TelemetryEventName,
  type TelemetryEventProps,
} from "./types";
export {
  extractDisplayName,
  formatWorkspaceGreeting,
  getSafeNextPath,
  MAX_FIRST_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateFirstName,
  validatePassword,
} from "./validation";
