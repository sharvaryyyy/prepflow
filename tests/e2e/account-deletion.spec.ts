import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

function expectedAuditHash(studentId: string): string {
  const digest = createHash("sha256")
    .update(studentId.trim().toLowerCase())
    .digest("hex");
  return `sha256:${digest}`;
}

test.describe("Story 1.4: Student deletes their account", () => {
  const createdUserIds: string[] = [];

  test.afterAll(async () => {
    const admin = createTestAdminClient();
    await deleteTaggedTestUsers(admin, createdUserIds);
  });

  test("protects /settings, focuses Cancel in AlertDialog, cancels cleanly, and deletes account + cascades + hashes audit rows + blocks re-login", async ({
    page,
  }) => {
    const admin = createTestAdminClient();
    const runId = Date.now().toString(36);
    const email = buildTaggedTestEmail(`e2e-del-${runId}`);
    const peerEmail = buildTaggedTestEmail(`e2e-del-peer-${runId}`);
    const password = `PrepFlow!${runId}`;

    // Unauthenticated hit on /settings redirects to /login?next=%2Fsettings.
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login\?next=%2Fsettings$/);

    const user = await createTaggedTestUser(admin, {
      email,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Aarav" },
    });
    createdUserIds.push(user.id);

    const peer = await createTaggedTestUser(admin, {
      email: peerEmail,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Priya" },
    });
    createdUserIds.push(peer.id);

    // Record audit rows both as actor and as target student.
    const auditInsert = await admin.from("audit_events").insert([
      {
        event_type: "authz_denied",
        actor_student_id: user.id,
        resource_type: "student",
        resource_id: peer.id,
        metadata: {},
      },
      {
        event_type: "authz_denied",
        actor_student_id: peer.id,
        resource_type: "student",
        resource_id: user.id,
        metadata: {},
      },
    ]);
    expect(auditInsert.error).toBeNull();

    // Log in via UI and create a TargetGoal so cascades cover target_goals + events.
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/workspace$/);

    await page.getByLabel("Target tier").click();
    await page.getByRole("option", { name: "FAANG / Big Tech" }).click();
    await page.getByLabel("Target date").fill("2028-09-15");
    await page.getByRole("button", { name: "Save goal" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    // Navigate to /settings from AccountMenu.
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(
      page.locator('[data-slot="breadcrumb-page"]', { hasText: "Settings" })
    ).toBeVisible();

    // Open AlertDialog -> Cancel is focused by default; Cancel and Esc abort without deletion.
    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/settings$/);

    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);

    // Confirm deletion inside AlertDialog -> redirects to /login?deleted=1 and shows toast.
    await page.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Delete account" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText("Account deleted.")).toBeVisible();

    // Session is cleared: protected routes redirect back to /login.
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?next=%2Fworkspace$/);

    // Deleted credentials are rejected.
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(
      page.getByText(
        "That email and password don't match. Check them and try again."
      )
    ).toBeVisible();

    // Verify Postgres cascades and hashed audit_events retention.
    const db = new Pool({ connectionString: requireEnv("SUPABASE_DB_URL") });
    try {
      const hash = expectedAuditHash(user.id);

      const students = await db.query(
        `select id from public.students where id = $1`,
        [user.id]
      );
      expect(students.rows).toHaveLength(0);

      const goals = await db.query(
        `select id from public.target_goals where student_id = $1`,
        [user.id]
      );
      expect(goals.rows).toHaveLength(0);

      const events = await db.query(
        `select id from public.events where student_id = $1`,
        [user.id]
      );
      expect(events.rows).toHaveLength(0);

      const actorAudit = await db.query<{
        actor_student_id: string | null;
        actor_hash: string | null;
      }>(
        `select actor_student_id, actor_hash
         from public.audit_events
         where actor_hash = $1`,
        [hash]
      );
      expect(actorAudit.rows).toHaveLength(1);
      expect(actorAudit.rows[0]?.actor_student_id).toBeNull();

      const targetAudit = await db.query<{ resource_id: string }>(
        `select resource_id
         from public.audit_events
         where resource_type = 'student' and resource_id = $1`,
        [hash]
      );
      expect(targetAudit.rows).toHaveLength(1);
    } finally {
      await db.end();
    }
  });
});
