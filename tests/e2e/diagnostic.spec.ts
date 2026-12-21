import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import {
  CANONICAL_ANSWER_KEYS,
  CANONICAL_PRACTICE_ITEMS,
} from "../../supabase/seed/canonical-content";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

test.describe("Story 1.2 (Part 2): Baseline diagnostic, skip self-rating, exit confirmation, and readiness", () => {
  const createdUserIds: string[] = [];

  test.afterAll(async () => {
    const admin = createTestAdminClient();
    await deleteTaggedTestUsers(admin, createdUserIds);
  });

  test("redirects /diagnostic without goal, supports exit confirmation and skip self-rating, and completes diagnostic once with calibrated readiness", async ({
    page,
  }) => {
    const admin = createTestAdminClient();
    const runId = Date.now().toString(36);
    const email = buildTaggedTestEmail(`e2e-diag-${runId}`);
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

    // Without active goal, /diagnostic redirects back to /workspace.
    await page.goto("/diagnostic");
    await expect(page).toHaveURL(/\/workspace$/);

    // Save TargetGoal first -> "Start baseline diagnostic" Next-step card appears.
    await page.getByLabel("Target tier").click();
    await page.getByRole("option", { name: "FAANG / Big Tech" }).click();
    await page.getByLabel("Target date").fill("2028-06-15");
    await page.getByRole("button", { name: "Save goal" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Start baseline diagnostic" })
    ).toBeVisible();
    await page.getByRole("link", { name: "Start baseline diagnostic" }).click();
    await expect(page).toHaveURL(/\/diagnostic$/);

    // Focus layout hides sidebar and shows 9:00 countdown + 1 of 9 progress.
    await expect(page.getByText("1 of 9")).toBeVisible();
    await expect(page.getByTestId("diagnostic-timer")).toBeVisible();

    const diagnosticItems = CANONICAL_PRACTICE_ITEMS.filter(
      (i) => i.is_diagnostic
    ).sort((a, b) => (a.diagnostic_order ?? 0) - (b.diagnostic_order ?? 0));

    // Back/Next preserves selection, then Exit confirmation Cancel keeps draft, and confirming Exit discards to /workspace.
    const firstOptionText = diagnosticItems[0]!.options![0]!.text;
    await page.getByText(firstOptionText).click();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("2 of 9")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByText("1 of 9")).toBeVisible();
    await expect(
      page.getByRole("radio", { name: firstOptionText })
    ).toBeChecked();

    await page.getByRole("button", { name: "Exit" }).click();
    await expect(page.getByText("Leave the diagnostic?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Leave the diagnostic?")).toBeHidden();
    await expect(
      page.getByRole("radio", { name: firstOptionText })
    ).toBeChecked();

    await page.getByRole("button", { name: "Exit" }).click();
    await page.getByRole("button", { name: "Exit diagnostic" }).click();
    await expect(page).toHaveURL(/\/workspace$/);

    // Re-enter /diagnostic and test skip self-rating flow.
    await page.getByRole("link", { name: "Start baseline diagnostic" }).click();
    await expect(page).toHaveURL(/\/diagnostic$/);

    await page.getByRole("button", { name: "Skip for now" }).click();
    await expect(
      page.getByRole("heading", { name: "Skip baseline diagnostic" })
    ).toBeVisible();

    const beginnerRadios = page.getByRole("radio", { name: /Beginner/i });
    const intermediateRadios = page.getByRole("radio", { name: /Intermediate/i });
    const confidentRadios = page.getByRole("radio", { name: /Confident/i });
    await beginnerRadios.nth(0).click();
    await intermediateRadios.nth(1).click();
    await confidentRadios.nth(2).click();
    await page.getByRole("button", { name: "Save and continue" }).click();

    await expect(page).toHaveURL(/\/workspace$/);
    await expect(page.getByText("Uncalibrated").first()).toBeVisible();

    // Skipped student can still launch diagnostic once later from /workspace.
    await page.getByRole("link", { name: "Start baseline diagnostic" }).click();
    await expect(page).toHaveURL(/\/diagnostic$/);

    // Verify incomplete submit validation jumps back to unanswered question before submitting.
    for (let idx = 0; idx < diagnosticItems.length - 1; idx += 1) {
      await page.getByRole("button", { name: "Next" }).click();
    }
    await expect(page.getByText("9 of 9")).toBeVisible();
    await page.getByRole("button", { name: "Submit diagnostic" }).click();
    await expect(page.getByText("1 of 9")).toBeVisible();
    await expect(
      page.getByText("Answer all 9 questions before submitting", {
        exact: false,
      })
    ).toBeVisible();

    const answerKeyMap = new Map(
      CANONICAL_ANSWER_KEYS.map((k) => [k.practice_item_id, k.correct_option_id!])
    );

    for (let idx = 0; idx < diagnosticItems.length; idx += 1) {
      const item = diagnosticItems[idx]!;
      const correctOptionId = answerKeyMap.get(item.id)!;
      const correctOptionText = item.options!.find(
        (opt) => opt.id === correctOptionId
      )!.text;

      await expect(page.getByText(`${idx + 1} of 9`)).toBeVisible();
      await page.getByText(correctOptionText).click();

      if (idx < diagnosticItems.length - 1) {
        await page.getByRole("button", { name: "Next" }).click();
      } else {
        await page.getByRole("button", { name: "Submit diagnostic" }).click();
      }
    }

    await expect(
      page.getByRole("heading", { name: "Diagnostic complete" })
    ).toBeVisible();
    await expect(page.getByText("9 of 9")).toBeVisible();
    await expect(page.getByText("47%", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Back to Today" }).click();
    await expect(page).toHaveURL(/\/workspace$/);
    await expect(page.getByText("47%", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Baseline diagnostic completed (9 of 9 correct)")
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Start baseline diagnostic" })
    ).toHaveCount(0);

    // Revisit /diagnostic via "View diagnostic summary" -> renders read-only summary without retake.
    await page.getByRole("link", { name: "View diagnostic summary" }).click();
    await expect(page).toHaveURL(/\/diagnostic$/);
    await expect(
      page.getByRole("heading", { name: "Diagnostic complete" })
    ).toBeVisible();
    await expect(page.getByText("47%", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Submit diagnostic" })
    ).toHaveCount(0);

    // Verify Postgres state directly.
    const db = new Pool({ connectionString: requireEnv("SUPABASE_DB_URL") });
    try {
      const studentRes = await db.query<{ status: string }>(
        `select status from public.students where id = $1`,
        [user.id]
      );
      expect(studentRes.rows[0]?.status).toBe("active");
    } finally {
      await db.end();
    }
  });
});
