import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

test.describe("Story 1.2 (Part 1): TargetGoal setup, timezone capture, expiry, and edit flows", () => {
  const createdUserIds: string[] = [];

  test.afterAll(async () => {
    const admin = createTestAdminClient();
    await deleteTaggedTestUsers(admin, createdUserIds);
  });

  test("validates, commits target goal and browser timezone, edits active goal, expires elapsed goal on read, and works on mobile", async ({
    page,
  }) => {
    const admin = createTestAdminClient();
    const runId = Date.now().toString(36);
    const email = buildTaggedTestEmail(`e2e-goal-${runId}`);
    const password = `PrepFlow!${runId}`;

    const user = await createTaggedTestUser(admin, {
      email,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Aarav" },
    });
    createdUserIds.push(user.id);

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL(/\/workspace$/);
    await expect(
      page.getByRole("heading", { name: "Welcome, Aarav." })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Set your target goal" })
    ).toBeVisible();

    // Empty submit validates fields and moves focus to Target tier.
    await page.getByRole("button", { name: "Save goal" }).click();
    await expect(page.getByText("Choose your target tier.")).toBeVisible();
    await expect(page.getByText("Choose a target date.")).toBeVisible();
    await expect(page.getByLabel("Target tier")).toBeFocused();

    // Select tier, enter companies, test past date validation, then submit future date.
    await page.getByLabel("Target tier").click();
    await page
      .getByRole("option", { name: "Product companies & startups" })
      .click();
    await page
      .getByLabel("Target companies (optional)")
      .fill("Razorpay, Atlassian");
    await page.getByLabel("Target date").fill("2020-01-01");
    await page.getByRole("button", { name: "Save goal" }).click();
    await expect(page.getByText("Choose a date after today.")).toBeVisible();

    await page.getByLabel("Target date").fill("2028-06-15");
    await page.getByRole("button", { name: "Save goal" }).click();

    await expect(page.getByText("Saved.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Your target goal" })
    ).toBeVisible();
    await expect(
      page.getByText("Product companies & startups")
    ).toBeVisible();
    await expect(page.getByText("Razorpay, Atlassian")).toBeVisible();
    await expect(page.getByText("Jun 15, 2028")).toBeVisible();

    // Verify Postgres persistence, once-captured timezone, and onboarding status.
    const db = new Pool({ connectionString: requireEnv("SUPABASE_DB_URL") });
    try {
      const studentRes = await db.query<{
        status: string;
        timezone: string;
        timezone_captured_at: string | null;
      }>(
        `select status, timezone, timezone_captured_at from public.students where id = $1`,
        [user.id]
      );
      expect(studentRes.rows[0]?.status).toBe("onboarding");
      expect(studentRes.rows[0]?.timezone_captured_at).not.toBeNull();
      const capturedTz = studentRes.rows[0]?.timezone;

      // Mobile viewport edit flow replaces active goal while keeping timezone immutable.
      await page.setViewportSize({ width: 375, height: 812 });
      await page.getByRole("button", { name: "Edit goal" }).click();
      await expect(
        page.getByRole("heading", { name: "Update your target goal" })
      ).toBeVisible();

      await page.getByLabel("Target tier").click();
      await page.getByRole("option", { name: "FAANG / Big Tech" }).click();
      await page.getByLabel("Target companies (optional)").fill("Google");
      await page.getByLabel("Target date").fill("2029-01-20");
      await page.getByRole("button", { name: "Save goal" }).click();

      await expect(page.getByText("Saved.")).toBeVisible();
      await expect(page.getByText("FAANG / Big Tech")).toBeVisible();
      await expect(page.getByText("Google")).toBeVisible();

      const goalsRes = await db.query<{ status: string }>(
        `select status from public.target_goals where student_id = $1 order by created_at asc`,
        [user.id]
      );
      expect(goalsRes.rows.map((r) => r.status)).toEqual([
        "expired",
        "active",
      ]);

      const tzAfterEdit = await db.query<{ timezone: string }>(
        `select timezone from public.students where id = $1`,
        [user.id]
      );
      expect(tzAfterEdit.rows[0]?.timezone).toBe(capturedTz);

      // Elapsed target_date transitions active -> expired on /workspace reload.
      await db.query(
        `update public.target_goals
         set target_date = (now() at time zone $2)::date
         where student_id = $1 and status = 'active'`,
        [user.id, capturedTz]
      );

      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Set your target goal" })
      ).toBeVisible();
    } finally {
      await db.end();
    }
  });
});
