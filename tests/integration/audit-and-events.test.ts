import { Pool } from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  createTestAnonClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

vi.mock("server-only", () => ({}));

import { assertStudentOwnership } from "@/modules/onboarding/audit";

describe("audit_events and events tables, RLS, log_event(), and immutability (INV-3, AD-7, AD-11)", () => {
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

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      const admin = createTestAdminClient();
      await deleteTaggedTestUsers(admin, createdUserIds);
    }
    if (pool) {
      await pool.end();
    }
  });

  test("RLS is enabled on audit_events and events with zero anon/authenticated access", async () => {
    const db = getPool();
    const rlsResult = await db.query<{
      tablename: string;
      rowsecurity: boolean;
    }>(
      `select tablename, rowsecurity
       from pg_tables
       where schemaname = 'public'
         and tablename in ('audit_events', 'events')
       order by tablename`
    );

    expect(rlsResult.rows).toEqual([
      { tablename: "audit_events", rowsecurity: true },
      { tablename: "events", rowsecurity: true },
    ]);

    const anonClient = createTestAnonClient();
    for (const table of ["audit_events", "events"] as const) {
      const sel = await anonClient.from(table).select("*");
      expect(sel.error).not.toBeNull();

      const ins = await anonClient.from(table).insert({});
      expect(ins.error).not.toBeNull();

      const upd = await anonClient.from(table).update({}).neq("id", "00000000-0000-0000-0000-000000000000");
      expect(upd.error).not.toBeNull();

      const del = await anonClient.from(table).delete().neq("id", "00000000-0000-0000-0000-000000000000");
      expect(del.error).not.toBeNull();
    }

    const unauthRpc = await anonClient.rpc("log_event", {
      event_name: "onboarding_started",
      event_props: {},
    });
    expect(unauthRpc.error).not.toBeNull();
    expect(unauthRpc.error?.code).toBe("42501");
  });

  test("signup and ensure_student emit idempotent student_created, log_event stamps auth.uid() and rejects PII/unknown events, and audit_events enforces authz + immutability", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);

    const emailA = buildTaggedTestEmail(`audit-a-${runId}`);
    const emailB = buildTaggedTestEmail(`audit-b-${runId}`);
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

    const emailUnconfirmed = buildTaggedTestEmail(`audit-unconf-${runId}`);
    const userUnconfirmed = await createTaggedTestUser(admin, {
      email: emailUnconfirmed,
      password,
      emailConfirm: false,
      userMetadata: { first_name: "Unconfirmed" },
    });
    createdUserIds.push(userUnconfirmed.id);

    // Trigger created exactly one student_created event for userA.
    const initialEvents = await db.query<{ name: string; student_id: string }>(
      `select name, student_id
       from public.events
       where student_id = $1 and name = 'student_created'`,
      [userA.id]
    );
    expect(initialEvents.rows).toHaveLength(1);

    // Authenticated client for Student A.
    const clientA = createTestAnonClient();
    const signInA = await clientA.auth.signInWithPassword({
      email: emailA,
      password,
    });
    expect(signInA.error).toBeNull();

    // Authenticated user still has zero direct access to audit_events and events (SELECT, INSERT, UPDATE, DELETE).
    for (const table of ["audit_events", "events"] as const) {
      const sel = await clientA.from(table).select("*");
      expect(sel.error).not.toBeNull();

      const ins = await clientA.from(table).insert({});
      expect(ins.error).not.toBeNull();

      const upd = await clientA
        .from(table)
        .update({})
        .neq("id", "00000000-0000-0000-0000-000000000000");
      expect(upd.error).not.toBeNull();

      const del = await clientA
        .from(table)
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");
      expect(del.error).not.toBeNull();
    }

    // Unconfirmed user calling log_event() directly is denied with 42501.
    const unconfirmedClient = createTestAnonClient();
    const signInUnconf = await unconfirmedClient.auth.signInWithPassword({
      email: emailUnconfirmed,
      password,
    });
    if (!signInUnconf.error && signInUnconf.data.session) {
      const unconfRpc = await unconfirmedClient.rpc("log_event", {
        event_name: "onboarding_started",
        event_props: {},
      });
      expect(unconfRpc.error).not.toBeNull();
      expect(unconfRpc.error?.code).toBe("42501");
    } else {
      // If Supabase blocks sign-in for unconfirmed users, verify SQL check directly for an unconfirmed auth.users id.
      const sqlClient = await db.connect();
      try {
        await sqlClient.query("begin");
        await sqlClient.query(
          `select set_config('request.jwt.claim.sub', $1, true),
                  set_config('request.jwt.claims', json_build_object('sub', $1, 'role', 'authenticated')::text, true)`,
          [userUnconfirmed.id]
        );
        await sqlClient.query(`set local role authenticated`);
        await expect(
          sqlClient.query(
            `select public.log_event('onboarding_started', '{}'::jsonb)`
          )
        ).rejects.toMatchObject({ code: "42501" });
      } finally {
        await sqlClient.query("rollback").catch(() => undefined);
        sqlClient.release();
      }
    }

    // Repeated ensure_student() is a no-op for student_created.
    const ensured1 = await clientA.rpc("ensure_student").single();
    expect(ensured1.error).toBeNull();
    const afterEnsure = await db.query<{ name: string }>(
      `select name from public.events where student_id = $1 and name = 'student_created'`,
      [userA.id]
    );
    expect(afterEnsure.rows).toHaveLength(1);

    // Self-heal recreates student_created cleanly without duplicating.
    await db.query(`delete from public.students where id = $1`, [userA.id]);
    const healed = await clientA.rpc("ensure_student").single();
    expect(healed.error).toBeNull();
    const healedAgain = await clientA.rpc("ensure_student").single();
    expect(healedAgain.error).toBeNull();

    const afterHealEvents = await db.query<{ name: string }>(
      `select name from public.events where student_id = $1 and name = 'student_created'`,
      [userA.id]
    );
    expect(afterHealEvents.rows).toHaveLength(1);

    // onboarding_started is idempotent per student and stamped with auth.uid().
    const ob1 = await clientA.rpc("log_event", {
      event_name: "onboarding_started",
      event_props: { entry: "workspace" },
    });
    expect(ob1.error).toBeNull();

    const ob2 = await clientA.rpc("log_event", {
      event_name: "onboarding_started",
      event_props: { entry: "workspace" },
    });
    expect(ob2.error).toBeNull();

    const obRows = await db.query<{ student_id: string; name: string }>(
      `select student_id, name
       from public.events
       where student_id = $1 and name = 'onboarding_started'`,
      [userA.id]
    );
    expect(obRows.rows).toHaveLength(1);
    expect(obRows.rows[0]?.student_id).toBe(userA.id);

    // Repeatable events (e.g. practice_item_opened) record multiple rows.
    const p1 = await clientA.rpc("log_event", {
      event_name: "practice_item_opened",
      event_props: { item_id: "dsa-arrays-1" },
    });
    const p2 = await clientA.rpc("log_event", {
      event_name: "practice_item_opened",
      event_props: { item_id: "dsa-arrays-2" },
    });
    expect(p1.error).toBeNull();
    expect(p2.error).toBeNull();
    const practiceRows = await db.query<{ id: string }>(
      `select id from public.events where student_id = $1 and name = 'practice_item_opened'`,
      [userA.id]
    );
    expect(practiceRows.rows).toHaveLength(2);

    // Unknown event name and PII keys are rejected with 22023 by log_event().
    const badName = await clientA.rpc("log_event", {
      event_name: "not_an_ad11_event",
      event_props: {},
    });
    expect(badName.error).not.toBeNull();
    expect(badName.error?.code).toBe("22023");

    for (const piiKey of [
      "name",
      "email",
      "first_name",
      "display_name",
      "full_name",
      "given_name",
      "last_name",
      "family_name",
      "phone",
      "user_email",
      "first-name",
    ]) {
      const badProps = await clientA.rpc("log_event", {
        event_name: "practice_item_opened",
        event_props: { [piiKey]: "redacted-test" },
      });
      expect(badProps.error).not.toBeNull();
      expect(badProps.error?.code).toBe("22023");
    }

    const nestedPii = await clientA.rpc("log_event", {
      event_name: "practice_item_opened",
      event_props: { context: { email: "aarav@college.edu" } },
    });
    expect(nestedPii.error).not.toBeNull();
    expect(nestedPii.error?.code).toBe("22023");

    // Table CHECK constraints also reject direct DB inserts with bad name or PII.
    await expect(
      db.query(
        `insert into public.events (student_id, name, props) values ($1, 'bad_event', '{}'::jsonb)`,
        [userA.id]
      )
    ).rejects.toThrow();
    await expect(
      db.query(
        `insert into public.events (student_id, name, props) values ($1, 'practice_item_opened', '{"email":"a@b.com"}'::jsonb)`,
        [userA.id]
      )
    ).rejects.toThrow();

    // Own-student ownership check writes zero audit rows.
    const ownResult = await assertStudentOwnership({
      actorStudentId: userA.id,
      ownerStudentId: userA.id,
      resourceType: "student",
      resourceId: userA.id,
    });
    expect(ownResult).toEqual({ ok: true, data: undefined });

    // Cross-student ownership check returns FORBIDDEN and writes one authz_denied row.
    const crossResult = await assertStudentOwnership({
      actorStudentId: userA.id,
      ownerStudentId: userB.id,
      resourceType: "student",
      resourceId: userB.id,
    });
    expect(crossResult).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });

    const auditRows = await db.query<{
      id: string;
      event_type: string;
      actor_student_id: string | null;
      actor_hash: string | null;
      resource_type: string;
      resource_id: string;
    }>(
      `select id, event_type, actor_student_id, actor_hash, resource_type, resource_id
       from public.audit_events
       where actor_student_id = $1 and resource_id = $2`,
      [userA.id, userB.id]
    );
    expect(auditRows.rows).toHaveLength(1);
    const auditRow = auditRows.rows[0]!;
    expect(auditRow.event_type).toBe("authz_denied");
    expect(auditRow.resource_type).toBe("student");

    // Immutability: DELETE and non-anonymization UPDATEs fail.
    await expect(
      db.query(`delete from public.audit_events where id = $1`, [auditRow.id])
    ).rejects.toThrow();
    await expect(
      db.query(
        `update public.audit_events set resource_id = 'tampered' where id = $1`,
        [auditRow.id]
      )
    ).rejects.toThrow();
    await expect(
      db.query(
        `update public.audit_events set actor_student_id = $1 where id = $2`,
        [userB.id, auditRow.id]
      )
    ).rejects.toThrow();
    await expect(
      db.query(
        `update public.audit_events set actor_hash = 'hash-before-clear' where id = $1`,
        [auditRow.id]
      )
    ).rejects.toThrow();

    // Anonymization UPDATE (Story 1.4 pattern) succeeds once, then actor_hash becomes immutable.
    await db.query(
      `update public.audit_events set actor_student_id = null, actor_hash = $1 where id = $2`,
      [`sha256-test-${runId}`, auditRow.id]
    );
    await expect(
      db.query(
        `update public.audit_events set actor_hash = 'tampered-hash' where id = $1`,
        [auditRow.id]
      )
    ).rejects.toThrow();

    // Deleting userA does not delete audit_events row (no ON DELETE CASCADE).
    // Also insert a second audit_events row with non-null actor_student_id = userB.id
    // and delete userB without manual anonymization to verify ON DELETE SET NULL succeeds.
    await assertStudentOwnership({
      actorStudentId: userB.id,
      ownerStudentId: userA.id,
      resourceType: "student",
      resourceId: userA.id,
    });
    const setNullTarget = await db.query<{ id: string }>(
      `select id from public.audit_events where actor_student_id = $1`,
      [userB.id]
    );
    expect(setNullTarget.rows).toHaveLength(1);
    const setNullAuditId = setNullTarget.rows[0]!.id;

    await deleteTaggedTestUsers(admin, [userA.id, userB.id]);
    const retainedAudit = await db.query<{
      id: string;
      actor_student_id: string | null;
      actor_hash: string | null;
    }>(
      `select id, actor_student_id, actor_hash
       from public.audit_events
       where id = $1`,
      [auditRow.id]
    );
    expect(retainedAudit.rows).toHaveLength(1);
    expect(retainedAudit.rows[0]).toMatchObject({
      id: auditRow.id,
      actor_student_id: null,
      actor_hash: `sha256-test-${runId}`,
    });

    const retainedSetNull = await db.query<{
      id: string;
      actor_student_id: string | null;
    }>(
      `select id, actor_student_id
       from public.audit_events
       where id = $1`,
      [setNullAuditId]
    );
    expect(retainedSetNull.rows).toEqual([
      { id: setNullAuditId, actor_student_id: null },
    ]);
  });
});
