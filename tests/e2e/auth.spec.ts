import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  deleteTaggedTestUserByEmail,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

test.describe("Story 1.1: Student auth, guard, and app shell", () => {
  const createdUserIds: string[] = [];
  const createdEmails: string[] = [];

  test.afterAll(async () => {
    const admin = createTestAdminClient();
    await deleteTaggedTestUsers(admin, createdUserIds);
    for (const email of createdEmails) {
      await deleteTaggedTestUserByEmail(admin, email);
    }
  });

  test("signup validation, registered-email obfuscation, confirmation gate, resend cooldown, confirm link, expired link, login, logout, and guard", async ({
    page,
  }) => {
    const admin = createTestAdminClient();
    const runId = Date.now().toString(36);
    const email = buildTaggedTestEmail(`e2e-flow-${runId}`);
    const password = `PrepFlow!${runId}`;
    createdEmails.push(email);

    // Unauthenticated hit on /workspace redirects to /login?next=/workspace with no message.
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?next=%2Fworkspace$/);
    await expect(page.getByRole("alert")).toHaveCount(0);

    // Switch to Sign up tab.
    await page.getByRole("tab", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/signup/);
    await expect(page.getByText("At least 6 characters.")).toBeVisible();

    // Missing first name validation.
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter your first name.")).toBeVisible();
    await expect(page.getByLabel("First name")).toBeFocused();

    // Weak password (5 characters) validation.
    await page.getByLabel("First name").fill("Aarav");
    await page.getByLabel("Password").fill("12345");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.locator("#password-error", { hasText: "At least 6 characters." })
    ).toBeVisible();

    // Valid email signup -> /check-email naming the address, no workspace session.
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/check-email\?/);
    await expect(page.getByText(email)).toBeVisible();

    // Duplicate email signup -> same /check-email page, no second account.
    await page.goto("/signup");
    await page.getByLabel("First name").fill("Aarav");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/check-email\?/);

    const db = new Pool({ connectionString: requireEnv("SUPABASE_DB_URL") });
    try {
      const countResult = await db.query<{ count: string }>(
        `select count(*)::text as count from auth.users where lower(email) = lower($1)`,
        [email]
      );
      expect(countResult.rows[0]?.count).toBe("1");
    } finally {
      await db.end();
    }

    // Confirmation gate: logging in before confirming shows alert + Resend link + 60s cooldown.
    await page.getByRole("link", { name: "Back to log in" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(
      page.getByText(`Confirm your email first. We sent a link to ${email}.`)
    ).toBeVisible();

    const resendBtn = page.getByRole("button", { name: "Resend link" });
    await resendBtn.click();
    await expect(page.getByText("Sent. Check your inbox.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Resend link \(\d+s\)/ })
    ).toBeDisabled();

    // Generate deterministic confirmation link via admin API and open /auth/confirm.
    const linkRes = await admin.auth.admin.generateLink({
      type: "signup",
      email,
      password,
    });
    expect(linkRes.error).toBeNull();
    expect(linkRes.data.properties).not.toBeNull();
    const properties = linkRes.data.properties!;
    const tokenHash = properties.hashed_token;
    const verificationType = properties.verification_type;
    if (linkRes.data.user?.id) {
      createdUserIds.push(linkRes.data.user.id);
    }

    const confirmPath = `/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(verificationType)}`;
    await page.goto(confirmPath);
    await expect(page).toHaveURL(/\/workspace$/);
    await expect(
      page.getByRole("heading", { name: "Welcome, Aarav." })
    ).toBeVisible();
    await expect(
      page.getByText("Your workspace is ready. Your starting point comes next.")
    ).toBeVisible();

    if (linkRes.data.user?.id) {
      const eventsDb = new Pool({
        connectionString: requireEnv("SUPABASE_DB_URL"),
      });
      try {
        const eventsRes = await eventsDb.query<{ name: string }>(
          `select name from public.events where student_id = $1 order by name`,
          [linkRes.data.user.id]
        );
        expect(eventsRes.rows.map((r) => r.name)).toEqual([
          "onboarding_started",
          "student_created",
        ]);
      } finally {
        await eventsDb.end();
      }
    }

    // Logged-in visit to /login or /signup redirects to /workspace.
    await page.goto("/login");
    await expect(page).toHaveURL(/\/workspace$/);
    await page.goto("/signup");
    await expect(page).toHaveURL(/\/workspace$/);

    // Sign out immediately -> /login with "Signed out." toast; /workspace now redirects.
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText("Signed out.")).toBeVisible();

    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?next=%2Fworkspace$/);

    // Re-opening used confirmation link shows link-expired message and grants no session.
    await page.goto(confirmPath);
    await expect(page).toHaveURL(/\/login\?error=link_expired/);
    await expect(
      page.getByText("That link has expired. Log in to get a new one.")
    ).toBeVisible();

    // Wrong password keeps email and clears password.
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(
      page.getByText(
        "That email and password don't match. Check them and try again."
      )
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await expect(page.getByLabel("Password")).toHaveValue("");

    // Hostile next=https://evil.com falls back to /workspace on login.
    await page.goto("/login?next=https%3A%2F%2Fevil.com");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/workspace$/);
  });

  test("session ended, unverified guard, theme persistence, and responsive breakpoints", async ({
    page,
    context,
  }) => {
    const admin = createTestAdminClient();
    const runId = Date.now().toString(36);
    const email = buildTaggedTestEmail(`e2e-guard-${runId}`);
    const password = `PrepFlow!${runId}`;
    const user = await createTaggedTestUser(admin, {
      email,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Priya" },
    });
    createdUserIds.push(user.id);

    // Expired/broken session cookie -> session-ended message with next kept.
    const supabaseRef = new URL(requireEnv("NEXT_PUBLIC_SUPABASE_URL")).hostname.split(".")[0];
    const cookieDomain = new URL(
      process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000"
    ).hostname;
    await context.addCookies([
      {
        name: `sb-${supabaseRef}-auth-token`,
        value: "expired-invalid-token",
        domain: cookieDomain,
        path: "/",
      },
    ]);
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?next=%2Fworkspace&reason=session_ended$/);
    await expect(
      page.getByText("Your session ended. Log in again to continue.")
    ).toBeVisible();

    // Log in via UI to get a live session.
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/workspace$/);
    await expect(
      page.getByRole("heading", { name: "Welcome, Priya." })
    ).toBeVisible();

    // Theme switching (Dark -> System) persists across reload.
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitemradio", { name: "System" }).click();

    // Breakpoint checks: 1280px (expanded), 800px (icon rail), 375px (mobile sheet).
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole("link", { name: "Today" })).toBeVisible();

    await page.setViewportSize({ width: 800, height: 800 });
    await expect(
      page.locator('[data-slot="sidebar"][data-state="collapsed"]')
    ).toBeVisible();

    await page.setViewportSize({ width: 375, height: 812 });
    const menuBtn = page.getByRole("button", { name: "Open menu" });
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();
    await expect(page.getByRole("link", { name: "Today" })).toBeVisible();
    await page.keyboard.press("Escape");

    // Unverified guard: clear email_confirmed_at on the live session in DB.
    const db = new Pool({ connectionString: requireEnv("SUPABASE_DB_URL") });
    try {
      await db.query(
        `update auth.users set email_confirmed_at = null where id = $1`,
        [user.id]
      );
    } finally {
      await db.end();
    }

    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?error=unconfirmed/);
    await expect(
      page.getByText(`Confirm your email first. We sent a link to ${email}.`)
    ).toBeVisible();
  });
});
