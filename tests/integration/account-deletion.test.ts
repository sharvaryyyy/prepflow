import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  createTestAnonClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

const { mockRequireStudent } = vi.hoisted(() => ({
  mockRequireStudent: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudent: mockRequireStudent,
}));

import {
  deleteStudentAccount,
  hashStudentIdForAudit,
} from "@/modules/onboarding/account-deletion";
import { assertStudentOwnership } from "@/modules/onboarding/audit";

describe("account deletion, audit anonymization, cascade removal, and retry safety (E01-REQ-08, AD-14, INV-1, INV-3)", () => {
  const createdUserIds: string[] = [];
  let pool: Pool | null = null;

  function getPool(): Pool {
    if (!pool) {
      pool = new Pool({
        connectionString: requireEnv("SUPABASE_DB_URL"),
      });
    }
    return pool;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      const admin = createTestAdminClient();
      await deleteTaggedTestUsers(admin, createdUserIds);
    }
    if (pool) {
      await pool.end();
    }
  });

  test("enforces single-shot resource_id sha256 anonymization on audit_events only when resource_type = 'student'", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);

    const userA = await createTaggedTestUser(admin, {
      email: buildTaggedTestEmail(`del-trig-a-${runId}`),
      password: `TestPass!${runId}`,
      emailConfirm: true,
      userMetadata: { first_name: "Aarav" },
    });
    createdUserIds.push(userA.id);

    const userB = await createTaggedTestUser(admin, {
      email: buildTaggedTestEmail(`del-trig-b-${runId}`),
      password: `TestPass!${runId}`,
      emailConfirm: true,
      userMetadata: { first_name: "Priya" },
    });
    createdUserIds.push(userB.id);

    await assertStudentOwnership({
      actorStudentId: userA.id,
      ownerStudentId: userB.id,
      resourceType: "target_goal",
      resourceId: "goal-immutable-1",
    });

    await assertStudentOwnership({
      actorStudentId: userB.id,
      ownerStudentId: userA.id,
      resourceType: "student",
      resourceId: userA.id,
    });

    const goalAudit = await db.query<{ id: string }>(
      `select id from public.audit_events
       where actor_student_id = $1 and resource_type = 'target_goal' and resource_id = 'goal-immutable-1'`,
      [userA.id]
    );
    expect(goalAudit.rows).toHaveLength(1);
    const goalAuditId = goalAudit.rows[0]!.id;

    const studentAudit = await db.query<{ id: string }>(
      `select id from public.audit_events
       where actor_student_id = $1 and resource_type = 'student' and resource_id = $2`,
      [userB.id, userA.id]
    );
    expect(studentAudit.rows).toHaveLength(1);
    const studentAuditId = studentAudit.rows[0]!.id;

    const hashA = hashStudentIdForAudit(userA.id);

    // Non-student resource_id cannot be hashed.
    await expect(
      db.query(
        `update public.audit_events set resource_id = $1 where id = $2`,
        [hashA, goalAuditId]
      )
    ).rejects.toMatchObject({ code: "42501" });

    // Student resource_id cannot be set to arbitrary unhashed text.
    await expect(
      db.query(
        `update public.audit_events set resource_id = 'tampered' where id = $1`,
        [studentAuditId]
      )
    ).rejects.toMatchObject({ code: "42501" });

    // Student resource_id can be anonymized once with sha256:<64hex>, then locked forever.
    await db.query(
      `update public.audit_events set resource_id = $1 where id = $2`,
      [hashA, studentAuditId]
    );

    const anotherHash = hashStudentIdForAudit(userB.id);
    await expect(
      db.query(
        `update public.audit_events set resource_id = $1 where id = $2`,
        [anotherHash, studentAuditId]
      )
    ).rejects.toMatchObject({ code: "42501" });
  });

  test("live deleteStudentAccount() anonymizes audit_events, deletes auth.users + owned rows, preserves peer rows, blocks re-login, and supports retry", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);

    const emailA = buildTaggedTestEmail(`del-a-${runId}`);
    const emailB = buildTaggedTestEmail(`del-b-${runId}`);
    const emailC = buildTaggedTestEmail(`del-c-${runId}`);
    const password = `TestPass!${runId}`;

    const userA = await createTaggedTestUser(admin, {
      email: emailA,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Aarav" },
    });
    createdUserIds.push(userA.id);

    const userB = await createTaggedTestUser(admin, {
      email: emailB,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Priya" },
    });
    createdUserIds.push(userB.id);

    const userC = await createTaggedTestUser(admin, {
      email: emailC,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Rohan" },
    });
    createdUserIds.push(userC.id);

    // Sign in as Student A and populate owned target_goals and events.
    const clientA = createTestAnonClient();
    const signInA = await clientA.auth.signInWithPassword({
      email: emailA,
      password,
    });
    expect(signInA.error).toBeNull();

    const goalRes = await clientA.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "product_startups",
      p_target_companies: "Razorpay",
      p_target_date: "2028-08-15",
      p_timezone: "Asia/Kolkata",
    });
    expect(goalRes.error).toBeNull();

    const eventRes = await clientA.rpc("log_event", {
      event_name: "onboarding_started",
      event_props: { source: "account-deletion-test" },
    });
    expect(eventRes.error).toBeNull();

    // Populate audit_events rows: A as actor (target_goal + student B) and B as actor targeting A.
    await assertStudentOwnership({
      actorStudentId: userA.id,
      ownerStudentId: userB.id,
      resourceType: "target_goal",
      resourceId: `goal-b-${runId}`,
    });
    await assertStudentOwnership({
      actorStudentId: userA.id,
      ownerStudentId: userB.id,
      resourceType: "student",
      resourceId: userB.id,
    });
    await assertStudentOwnership({
      actorStudentId: userB.id,
      ownerStudentId: userA.id,
      resourceType: "student",
      resourceId: userA.id,
    });

    const studentARes = await db.query(
      `select id, display_name, status, timezone, timezone_captured_at, created_at, updated_at
       from public.students where id = $1`,
      [userA.id]
    );
    expect(studentARes.rows).toHaveLength(1);
    const studentA = studentARes.rows[0]!;

    // Unauthenticated / cross-student checks refuse deletion with zero mutations.
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });
    const unauthRes = await deleteStudentAccount();
    expect(unauthRes.ok).toBe(false);

    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: { user: userA, student: studentA },
    });
    const crossRes = await deleteStudentAccount(userB.id);
    expect(crossRes).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    // Live deleteStudentAccount() on un-anonymized userA performs audit anonymization + user deletion.
    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: { user: userA, student: studentA },
    });
    const deleteARes = await deleteStudentAccount();
    expect(deleteARes).toEqual({ ok: true, data: undefined });

    // auth.users and all student-owned tables have zero rows for userA.
    const authUserACheck = await admin.auth.admin.getUserById(userA.id);
    expect(authUserACheck.data.user).toBeNull();

    const studentsACheck = await db.query(
      `select id from public.students where id = $1`,
      [userA.id]
    );
    expect(studentsACheck.rows).toHaveLength(0);

    const goalsACheck = await db.query(
      `select id from public.target_goals where student_id = $1`,
      [userA.id]
    );
    expect(goalsACheck.rows).toHaveLength(0);

    const eventsACheck = await db.query(
      `select id from public.events where student_id = $1`,
      [userA.id]
    );
    expect(eventsACheck.rows).toHaveLength(0);

    // Audit rows for userA are retained with sha256 hashes (no unhashed userA ID remains).
    const hashA = hashStudentIdForAudit(userA.id);
    const actorRetained = await db.query<{
      actor_student_id: string | null;
      actor_hash: string | null;
      resource_type: string;
      resource_id: string;
    }>(
      `select actor_student_id, actor_hash, resource_type, resource_id
       from public.audit_events
       where actor_hash = $1`,
      [hashA]
    );
    expect(actorRetained.rows.length).toBeGreaterThanOrEqual(2);
    for (const row of actorRetained.rows) {
      expect(row.actor_student_id).toBeNull();
      expect(row.actor_hash).toBe(hashA);
    }

    const peerTargetUntouched = actorRetained.rows.find(
      (row) => row.resource_type === "student"
    );
    expect(peerTargetUntouched?.resource_id).toBe(userB.id);

    const targetRetained = await db.query<{
      actor_student_id: string | null;
      actor_hash: string | null;
      resource_type: string;
      resource_id: string;
    }>(
      `select actor_student_id, actor_hash, resource_type, resource_id
       from public.audit_events
       where resource_type = 'student' and resource_id = $1`,
      [hashA]
    );
    expect(targetRetained.rows).toHaveLength(1);
    expect(targetRetained.rows[0]).toMatchObject({
      actor_student_id: userB.id,
      actor_hash: null,
      resource_type: "student",
      resource_id: hashA,
    });

    // Peer userB's student row remains intact.
    const peerStudentCheck = await db.query(
      `select id from public.students where id = $1`,
      [userB.id]
    );
    expect(peerStudentCheck.rows).toHaveLength(1);

    // Attempting to log in with deleted userA credentials fails.
    const postDeleteLogin = await createTestAnonClient().auth.signInWithPassword({
      email: emailA,
      password,
    });
    expect(postDeleteLogin.error).not.toBeNull();
    expect(postDeleteLogin.data.session).toBeNull();

    // Retry safety verified separately on userC: pre-anonymize audit rows as if an earlier
    // deleteStudentAccount() attempt anonymized audit_events before deleteUser() failed.
    await assertStudentOwnership({
      actorStudentId: userC.id,
      ownerStudentId: userB.id,
      resourceType: "target_goal",
      resourceId: `goal-c-retry-${runId}`,
    });
    await assertStudentOwnership({
      actorStudentId: userB.id,
      ownerStudentId: userC.id,
      resourceType: "student",
      resourceId: userC.id,
    });

    const hashC = hashStudentIdForAudit(userC.id);
    await db.query(
      `update public.audit_events
       set actor_student_id = null, actor_hash = $1
       where actor_student_id = $2`,
      [hashC, userC.id]
    );
    await db.query(
      `update public.audit_events
       set resource_id = $1
       where resource_type = 'student' and resource_id = $2`,
      [hashC, userC.id]
    );

    const studentCRes = await db.query(
      `select id, display_name, status, timezone, timezone_captured_at, created_at, updated_at
       from public.students where id = $1`,
      [userC.id]
    );
    expect(studentCRes.rows).toHaveLength(1);

    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: { user: userC, student: studentCRes.rows[0]! },
    });
    const retryDeleteCRes = await deleteStudentAccount();
    expect(retryDeleteCRes).toEqual({ ok: true, data: undefined });

    const authUserCCheck = await admin.auth.admin.getUserById(userC.id);
    expect(authUserCCheck.data.user).toBeNull();
  });
});
