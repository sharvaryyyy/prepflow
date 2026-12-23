import {
  ROLE_TRACKS,
  SKILL_PROFILE_CATEGORIES,
  SKILL_PROFILE_LEVELS,
  TARGET_TIERS,
  type RoleTrack,
  type SaveTargetGoalInput,
  type SkillProfileCategory,
  type SkillProfileLevel,
  type SkipDiagnosticInput,
  type TargetTier,
} from "./types";

export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_FIRST_NAME_LENGTH = 80;
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const MAX_TIMEZONE_LENGTH = 100;
export const MAX_TARGET_COMPANIES_LENGTH = 200;

export const ROLE_TRACK_LABELS: Record<RoleTrack, string> = {
  swe_tech: "SWE / Tech",
};

export const TARGET_TIER_OPTIONS: ReadonlyArray<{
  value: TargetTier;
  label: string;
}> = [
  { value: "faang_big_tech", label: "FAANG / Big Tech" },
  { value: "product_startups", label: "Product companies & startups" },
  { value: "service_campus", label: "Service-based & campus placements" },
];

export const TARGET_TIER_LABELS: Record<TargetTier, string> = {
  faang_big_tech: "FAANG / Big Tech",
  product_startups: "Product companies & startups",
  service_campus: "Service-based & campus placements",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

let cachedSupportedTimezones: Set<string> | null = null;

function getSupportedTimezones(): Set<string> | null {
  if (cachedSupportedTimezones) return cachedSupportedTimezones;
  if (
    typeof Intl !== "undefined" &&
    typeof Intl.supportedValuesOf === "function"
  ) {
    try {
      cachedSupportedTimezones = new Set(Intl.supportedValuesOf("timeZone"));
      return cachedSupportedTimezones;
    } catch {
      return null;
    }
  }
  return null;
}

export function isValidIanaTimezone(
  candidate: string | null | undefined
): boolean {
  if (typeof candidate !== "string") return false;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length > MAX_TIMEZONE_LENGTH || /\s/.test(trimmed)) {
    return false;
  }

  const supported = getSupportedTimezones();
  if (supported?.has(trimmed)) {
    return true;
  }

  if (trimmed !== "UTC" && !trimmed.includes("/")) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(
  candidate: string | null | undefined
): string {
  if (!isValidIanaTimezone(candidate)) {
    return DEFAULT_TIMEZONE;
  }
  return candidate!.trim();
}

export function getTodayInTimezone(
  timezone: string,
  now = new Date()
): string {
  const validTz = normalizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: validTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

export function getTomorrowInTimezone(
  timezone: string,
  now = new Date()
): string {
  const todayIso = getTodayInTimezone(timezone, now);
  const [yearStr, monthStr, dayStr] = todayIso.split("-");
  const next = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr) + 1)
  );
  return next.toISOString().slice(0, 10);
}

export function isValidIsoDate(dateStr: string): boolean {
  const match = ISO_DATE_PATTERN.exec(dateStr);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

export function formatTargetDate(targetDate: string): string {
  if (!isValidIsoDate(targetDate)) return targetDate;
  const [year, month, day] = targetDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function validateRoleTrack(
  roleTrack: string | null | undefined
): string | null {
  if (roleTrack === undefined || roleTrack === null) return null;
  if (typeof roleTrack !== "string") {
    return "PrepFlow v1 supports SWE and tech tracks only.";
  }
  const trimmed = roleTrack.trim();
  if (!trimmed || !ROLE_TRACKS.includes(trimmed as RoleTrack)) {
    return "PrepFlow v1 supports SWE and tech tracks only.";
  }
  return null;
}

export function validateTargetTier(targetTier: string): string | null {
  const trimmed = typeof targetTier === "string" ? targetTier.trim() : "";
  if (!trimmed || !TARGET_TIERS.includes(trimmed as TargetTier)) {
    return "Choose your target tier.";
  }
  return null;
}

export function validateTargetCompanies(
  targetCompanies: string | null | undefined
): string | null {
  if (targetCompanies === undefined || targetCompanies === null) return null;
  if (typeof targetCompanies !== "string") {
    return "Enter valid company names.";
  }
  const trimmed = targetCompanies.trim();
  if (trimmed.length > MAX_TARGET_COMPANIES_LENGTH) {
    return `Target companies must be ${MAX_TARGET_COMPANIES_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateTargetDate(
  targetDate: string,
  timezone: string,
  now = new Date()
): string | null {
  const trimmed = typeof targetDate === "string" ? targetDate.trim() : "";
  if (!trimmed) {
    return "Choose a target date.";
  }
  if (!isValidIsoDate(trimmed)) {
    return "Enter a valid target date.";
  }
  const today = getTodayInTimezone(timezone, now);
  if (trimmed <= today) {
    return "Choose a date after today.";
  }
  return null;
}

export function validateTargetGoalInput(
  input: SaveTargetGoalInput,
  effectiveTimezone: string,
  now = new Date()
):
  | {
      ok: true;
      value: {
        roleTrack: RoleTrack;
        targetTier: TargetTier;
        targetCompanies: string;
        targetDate: string;
        timezone: string;
      };
    }
  | { ok: false; fieldErrors: Record<string, string> } {
  const normalizedTz = normalizeTimezone(effectiveTimezone);
  const fieldErrors: Record<string, string> = {};

  const roleTrackError = validateRoleTrack(input.roleTrack);
  if (roleTrackError) fieldErrors.roleTrack = roleTrackError;

  const targetTierError = validateTargetTier(input.targetTier);
  if (targetTierError) fieldErrors.targetTier = targetTierError;

  const targetCompaniesError = validateTargetCompanies(input.targetCompanies);
  if (targetCompaniesError) fieldErrors.targetCompanies = targetCompaniesError;

  const targetDateError = validateTargetDate(
    input.targetDate,
    normalizedTz,
    now
  );
  if (targetDateError) fieldErrors.targetDate = targetDateError;

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    value: {
      roleTrack: "swe_tech",
      targetTier: input.targetTier.trim() as TargetTier,
      targetCompanies:
        typeof input.targetCompanies === "string"
          ? input.targetCompanies.trim()
          : "",
      targetDate: input.targetDate.trim(),
      timezone: normalizedTz,
    },
  };
}

export function getSafeNextPath(
  next: string | null | undefined,
  fallback = "/workspace"
): string {
  if (!next) return fallback;

  const trimmed = next.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (trimmed.includes("\\") || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  try {
    const decoded = decodeURIComponent(trimmed);
    if (
      decoded.startsWith("//") ||
      decoded.startsWith("/\\") ||
      decoded.includes("\\") ||
      /[\u0000-\u001f\u007f]/.test(decoded)
    ) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://prepflow.local");
    if (parsed.origin !== "http://prepflow.local") return fallback;
    if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
      return fallback;
    }
    const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
    if (
      normalizedPath === "/login" ||
      normalizedPath === "/signup" ||
      normalizedPath === "/check-email" ||
      normalizedPath === "/auth" ||
      normalizedPath.startsWith("/auth/")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function validateFirstName(firstName: string): string | null {
  if (typeof firstName !== "string") {
    return "Enter your first name.";
  }
  const trimmed = firstName.trim();
  if (!trimmed) {
    return "Enter your first name.";
  }
  if (trimmed.length > MAX_FIRST_NAME_LENGTH) {
    return `First name must be ${MAX_FIRST_NAME_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateEmail(email: string): string | null {
  if (typeof email !== "string") {
    return "Enter your email address.";
  }
  const trimmed = email.trim();
  if (!trimmed) {
    return "Enter your email address.";
  }
  if (
    trimmed.length > MAX_EMAIL_LENGTH ||
    trimmed.includes("..") ||
    !EMAIL_PATTERN.test(trimmed)
  ) {
    return "Enter a valid email address.";
  }
  return null;
}

export function validatePassword(
  password: string,
  mode: "login" | "signup"
): string | null {
  if (typeof password !== "string" || !password) {
    return mode === "signup"
      ? "At least 6 characters."
      : "Enter your password.";
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return mode === "signup"
      ? `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`
      : "Enter a valid password.";
  }
  if (
    mode === "signup" &&
    (password.length < MIN_PASSWORD_LENGTH || !password.trim())
  ) {
    return "At least 6 characters.";
  }
  return null;
}

export function extractDisplayName(
  metadata: Record<string, unknown> | null | undefined
): string {
  if (!metadata) return "";

  const firstName =
    typeof metadata.first_name === "string" ? metadata.first_name.trim() : "";
  if (firstName) return firstName.slice(0, MAX_FIRST_NAME_LENGTH);

  const givenName =
    typeof metadata.given_name === "string" ? metadata.given_name.trim() : "";
  if (givenName) return givenName.slice(0, MAX_FIRST_NAME_LENGTH);

  const fullNameRaw =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";
  const fullName = fullNameRaw.trim();
  if (!fullName) return "";

  return (fullName.split(/\s+/)[0] ?? "").slice(0, MAX_FIRST_NAME_LENGTH);
}

export function formatWorkspaceGreeting(
  displayName: string | null | undefined
): string {
  const trimmed = displayName?.trim();
  return trimmed ? `Welcome, ${trimmed}.` : "Welcome.";
}

export const SKILL_PROFILE_CATEGORY_LABELS: Record<
  SkillProfileCategory,
  { title: string; description: string }
> = {
  dsa: {
    title: "Data Structures & Algorithms",
    description: "Arrays, trees, graphs, recursion, and dynamic programming",
  },
  core_cs: {
    title: "Core CS",
    description: "Object-oriented design, DBMS, operating systems, and networks",
  },
  aptitude: {
    title: "Quantitative & Logical Aptitude",
    description: "Percentages, work-time rates, probability, and reasoning",
  },
};

export const SKILL_PROFILE_LEVEL_OPTIONS: ReadonlyArray<{
  value: SkillProfileLevel;
  label: string;
  description: string;
}> = [
  {
    value: "beginner",
    label: "Beginner",
    description: "Still building core foundations",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    description: "Know the basics, working on speed and accuracy",
  },
  {
    value: "confident",
    label: "Confident",
    description: "Ready for timed interview-style problems",
  },
];

export const SKILL_PROFILE_LEVEL_LABELS: Record<SkillProfileLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  confident: "Confident",
};

export function validateSkillProfileLevel(
  level: string | null | undefined
): string | null {
  const trimmed = typeof level === "string" ? level.trim() : "";
  if (!trimmed || !SKILL_PROFILE_LEVELS.includes(trimmed as SkillProfileLevel)) {
    return "Choose your comfort level.";
  }
  return null;
}

export function validateSkipDiagnosticInput(
  input: SkipDiagnosticInput | null | undefined
):
  | {
      ok: true;
      value: Record<SkillProfileCategory, SkillProfileLevel>;
    }
  | {
      ok: false;
      fieldErrors: Record<string, string>;
    } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      ok: false,
      fieldErrors: {
        dsa: "Choose your comfort level.",
        core_cs: "Choose your comfort level.",
        aptitude: "Choose your comfort level.",
      },
    };
  }

  const fieldErrors: Record<string, string> = {};
  for (const category of SKILL_PROFILE_CATEGORIES) {
    const err = validateSkillProfileLevel(input[category]);
    if (err) {
      fieldErrors[category] = err;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    value: {
      dsa: input.dsa.trim() as SkillProfileLevel,
      core_cs: input.core_cs.trim() as SkillProfileLevel,
      aptitude: input.aptitude.trim() as SkillProfileLevel,
    },
  };
}

export function getFirstSearchParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = params[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : undefined;
  }
  return undefined;
}

export function parseAuthSearchParams(
  params: Record<string, string | string[] | undefined>
): {
  nextPath: string;
  hasExplicitNext: boolean;
  emailParam: string;
} {
  const rawNext = getFirstSearchParam(params, "next");
  const nextPath = getSafeNextPath(rawNext, "/workspace");
  const hasExplicitNext = Boolean(
    rawNext && getSafeNextPath(rawNext, "") !== ""
  );
  const emailParam = getFirstSearchParam(params, "email")?.trim() ?? "";
  return { nextPath, hasExplicitNext, emailParam };
}
