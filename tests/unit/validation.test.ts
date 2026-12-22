import { describe, expect, test } from "vitest";
import {
  extractDisplayName,
  formatWorkspaceGreeting,
  getSafeNextPath,
  validateEmail,
  validateFirstName,
  validatePassword,
} from "@/modules/onboarding/validation";

describe("getSafeNextPath", () => {
  test("accepts same-origin relative paths", () => {
    expect(getSafeNextPath("/workspace")).toBe("/workspace");
    expect(getSafeNextPath("/workspace?tab=today")).toBe("/workspace?tab=today");
    expect(getSafeNextPath("/practice/two-sum")).toBe("/practice/two-sum");
  });

  test("rejects hostile or malformed next paths and falls back to /workspace", () => {
    expect(getSafeNextPath("https://evil.com")).toBe("/workspace");
    expect(getSafeNextPath("http://evil.com/workspace")).toBe("/workspace");
    expect(getSafeNextPath("//evil.com")).toBe("/workspace");
    expect(getSafeNextPath("/\\evil.com")).toBe("/workspace");
    expect(getSafeNextPath("/%2fevil.com")).toBe("/workspace");
    expect(getSafeNextPath("/%5cevil.com")).toBe("/workspace");
    expect(getSafeNextPath("javascript:alert(1)")).toBe("/workspace");
    expect(getSafeNextPath("")).toBe("/workspace");
    expect(getSafeNextPath("   ")).toBe("/workspace");
    expect(getSafeNextPath(null)).toBe("/workspace");
    expect(getSafeNextPath(undefined)).toBe("/workspace");
  });

  test("rejects auth routes as next paths to prevent redirect loops", () => {
    expect(getSafeNextPath("/login")).toBe("/workspace");
    expect(getSafeNextPath("/login/")).toBe("/workspace");
    expect(getSafeNextPath("/login?next=/workspace")).toBe("/workspace");
    expect(getSafeNextPath("/signup")).toBe("/workspace");
    expect(getSafeNextPath("/signup/")).toBe("/workspace");
    expect(getSafeNextPath("/check-email?email=a@b.com")).toBe("/workspace");
    expect(getSafeNextPath("/check-email/")).toBe("/workspace");
    expect(getSafeNextPath("/auth/callback")).toBe("/workspace");
    expect(getSafeNextPath("/auth/confirm")).toBe("/workspace");
    expect(getSafeNextPath("/workspace%0aSet-Cookie:x=1")).toBe("/workspace");
    expect(getSafeNextPath("/workspace%00")).toBe("/workspace");
  });
});

describe("field validation", () => {
  test("requires first name on signup", () => {
    expect(validateFirstName("")).toBe("Enter your first name.");
    expect(validateFirstName("   ")).toBe("Enter your first name.");
    expect(validateFirstName("Aarav")).toBeNull();
  });

  test("validates email format", () => {
    expect(validateEmail("")).toBe("Enter your email address.");
    expect(validateEmail("not-an-email")).toBe("Enter a valid email address.");
    expect(validateEmail("aarav@college.edu")).toBeNull();
  });

  test("validates password policy by mode", () => {
    expect(validatePassword("", "signup")).toBe("At least 6 characters.");
    expect(validatePassword("      ", "signup")).toBe("At least 6 characters.");
    expect(validatePassword("12345", "signup")).toBe("At least 6 characters.");
    expect(validatePassword("123456", "signup")).toBeNull();
    expect(validatePassword("a".repeat(129), "signup")).toBe(
      "Password must be 128 characters or fewer."
    );

    expect(validatePassword("", "login")).toBe("Enter your password.");
    expect(validatePassword("1", "login")).toBeNull();
  });

  test("rejects consecutive dots or oversized emails", () => {
    expect(validateEmail("bad..email@college.edu")).toBe(
      "Enter a valid email address."
    );
    expect(validateEmail(`${"a".repeat(250)}@b.com`)).toBe(
      "Enter a valid email address."
    );
  });
});

describe("display name and greeting", () => {
  test("prefers first_name, then given_name, then first word of full_name or name", () => {
    expect(extractDisplayName({ first_name: " Aarav " })).toBe("Aarav");
    expect(extractDisplayName({ first_name: "A".repeat(100) })).toHaveLength(80);
    expect(
      extractDisplayName({ given_name: "Priya", full_name: "Priya Sharma" })
    ).toBe("Priya");
    expect(extractDisplayName({ full_name: "  Priya   Sharma " })).toBe(
      "Priya"
    );
    expect(extractDisplayName({ name: "Rohan Verma" })).toBe("Rohan");
    expect(extractDisplayName({})).toBe("");
    expect(extractDisplayName(null)).toBe("");
  });

  test("formats workspace greeting with fallback when name is empty", () => {
    expect(formatWorkspaceGreeting("Aarav")).toBe("Welcome, Aarav.");
    expect(formatWorkspaceGreeting("  ")).toBe("Welcome.");
    expect(formatWorkspaceGreeting("")).toBe("Welcome.");
    expect(formatWorkspaceGreeting(null)).toBe("Welcome.");
  });
});
