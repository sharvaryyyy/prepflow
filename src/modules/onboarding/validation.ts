export const MIN_PASSWORD_LENGTH = 6;
export const MAX_FIRST_NAME_LENGTH = 80;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
      decoded.includes("\\")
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
    if (
      parsed.pathname === "/login" ||
      parsed.pathname === "/signup" ||
      parsed.pathname === "/check-email" ||
      parsed.pathname.startsWith("/auth/")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function validateFirstName(firstName: string): string | null {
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
  const trimmed = email.trim();
  if (!trimmed) {
    return "Enter your email address.";
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address.";
  }
  return null;
}

export function validatePassword(
  password: string,
  mode: "login" | "signup"
): string | null {
  if (!password) {
    return mode === "signup"
      ? "At least 6 characters."
      : "Enter your password.";
  }
  if (mode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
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
  if (firstName) return firstName;

  const givenName =
    typeof metadata.given_name === "string" ? metadata.given_name.trim() : "";
  if (givenName) return givenName;

  const fullNameRaw =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";
  const fullName = fullNameRaw.trim();
  if (!fullName) return "";

  return fullName.split(/\s+/)[0] ?? "";
}

export function formatWorkspaceGreeting(
  displayName: string | null | undefined
): string {
  const trimmed = displayName?.trim();
  return trimmed ? `Welcome, ${trimmed}.` : "Welcome.";
}
