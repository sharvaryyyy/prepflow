import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool } from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  createTestAnonClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

let activeServerClient: SupabaseClient | null = null;

vi.mock("server-only", () => ({}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [],
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (!activeServerClient) {
      throw new Error("activeServerClient not initialized");
    }
    return activeServerClient;
  },
}));

import { assertStudentOwnership } from "@/modules/onboarding/audit";
import { getTargetGoalById } from "@/modules/onboarding/goal";

describe("target_goals schema, RLS, timezone immutability, expiry on read, and audit denial", () => {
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

  test("RLS is enabled on target_goals and anon/direct authenticated mutations are denied", async () => {
    const db = getPool();
    const rlsRes = await db.query<{ rowsecurity: boolean }>(
      `select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'target_goals'`
    );
    expect(rlsRes.rows).toHaveLength(1);
    expect(rlsRes.rows[0]?.rowsecurity).toBe(true);

    const anonClient = createTestAnonClient();
    const anonSelect = await anonClient.from("target_goals").select("*");
    expect(anonSelect.error).not.toBeNull();

    const anonRpc = await anonClient.rpc("get_active_target_goal");
    expect(anonRpc.error).not.toBeNull();
    expect(anonRpc.error?.code).toBe("42501");
  });

  test("save_target_goal, timezone capture/immutability, partial unique index, expiry-on-read, and cross-student denial", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);
    const password = `TestPass!${runId}`;

    const emailA = buildTaggedTestEmail(`goal-a-${runId}`);
    const emailB = buildTaggedTestEmail(`goal-b-${runId}`);
    const emailUnconf = buildTaggedTestEmail(`goal-unconf-${runId}`);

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

    const userUnconf = await createTaggedTestUser(admin, {
      email: emailUnconf,
      password,
      emailConfirm: false,
      userMetadata: { first_name: "Unconfirmed" },
    });
    createdUserIds.push(userUnconf.id);

    // Unconfirmed user cannot call save_target_goal or get_active_target_goal.
    const sqlClient = await db.connect();
    try {
      await sqlClient.query("begin");
      await sqlClient.query(
        `select set_config('request.jwt.claim.sub', $1, true),
                set_config('request.jwt.claims', json_build_object('sub', $1, 'role', 'authenticated')::text, true)`,
        [userUnconf.id]
      );
      await sqlClient.query(`set local role authenticated`);
      await expect(
        sqlClient.query(`select * from public.get_active_target_goal()`)
      ).rejects.toMatchObject({ code: "42501" });
      await expect(
        sqlClient.query(
          `select * from public.save_target_goal('swe_tech', 'faang_big_tech', '', '2099-01-01'::date, 'Asia/Kolkata')`
        )
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await sqlClient.query("rollback").catch(() => undefined);
      sqlClient.release();
    }

    const clientA = createTestAnonClient();
    const signInA = await clientA.auth.signInWithPassword({
      email: emailA,
      password,
    });
    expect(signInA.error).toBeNull();

    const clientB = createTestAnonClient();
    const signInB = await clientB.auth.signInWithPassword({
      email: emailB,
      password,
    });
    expect(signInB.error).toBeNull();

    // Direct writes on target_goals are denied for authenticated clients (AD-8).
    const directInsert = await clientA.from("target_goals").insert({
      student_id: userA.id,
      role_track: "swe_tech",
      target_tier: "faang_big_tech",
      target_date: "2099-01-01",
    });
    expect(directInsert.error).not.toBeNull();

    const directUpdate = await clientA
      .from("target_goals")
      .update({ target_tier: "service_campus" })
      .eq("student_id", userA.id);
    expect(directUpdate.error).not.toBeNull();

    const directDelete = await clientA
      .from("target_goals")
      .delete()
      .eq("student_id", userA.id);
    expect(directDelete.error).not.toBeNull();

    // Postgres 22023 validation checks in save_target_goal.
    const badRoleTrack = await clientA.rpc("save_target_goal", {
      p_role_track: "non_tech",
      p_target_tier: "faang_big_tech",
      p_target_companies: "Google",
      p_target_date: "2099-01-01",
      p_timezone: "America/New_York",
    });
    expect(badRoleTrack.error?.code).toBe("22023");

    const badTier = await clientA.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "invalid_tier",
      p_target_companies: "Google",
      p_target_date: "2099-01-01",
      p_timezone: "America/New_York",
    });
    expect(badTier.error?.code).toBe("22023");

    const badCompanies = await clientA.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "faang_big_tech",
      p_target_companies: "a".repeat(201),
      p_target_date: "2099-01-01",
      p_timezone: "America/New_York",
    });
    expect(badCompanies.error?.code).toBe("22023");

    const todayInNyRes = await db.query<{ today_ny: string }>(
      `select (now() at time zone 'America/New_York')::date::text as today_ny`
    );
    const todayInNy = todayInNyRes.rows[0]!.today_ny;
    const todayDate = await clientA.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "faang_big_tech",
      p_target_companies: "Google",
      p_target_date: todayInNy,
      p_timezone: "America/New_York",
    });
    expect(todayDate.error?.code).toBe("22023");

    // Invalid past date fails with 22023 and mutates neither students.timezone nor target_goals.
    const badDate = await clientA.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "faang_big_tech",
      p_target_companies: "Google",
      p_target_date: "2020-01-01",
      p_timezone: "America/New_York",
    });
    expect(badDate.error).not.toBeNull();
    expect(badDate.error?.code).toBe("22023");

    const studentBeforeRes = await db.query<{
      timezone: string;
      timezone_captured_at: string | null;
    }>(
      `select timezone, timezone_captured_at from public.students where id = $1`,
      [userA.id]
    );
    expect(studentBeforeRes.rows[0]?.timezone_captured_at).toBeNull();

    // First valid save captures timezone once (America/New_York) and creates active goal.
    const firstSave = await clientA
      .rpc("save_target_goal", {
        p_role_track: "swe_tech",
        p_target_tier: "product_startups",
        p_target_companies: "  Razorpay, Stripe  ",
        p_target_date: "2099-05-10",
        p_timezone: "America/New_York",
      })
      .single();
    expect(firstSave.error).toBeNull();
    const firstGoal = firstSave.data as {
      id: string;
      status: string;
      updated_at: string;
    };
    expect(firstGoal).toMatchObject({
      student_id: userA.id,
      role_track: "swe_tech",
      target_tier: "product_startups",
      target_companies: "Razorpay, Stripe",
      target_date: "2099-05-10",
      status: "active",
    });

    const studentAfterFirst = await db.query<{
      timezone: string;
      timezone_captured_at: string | null;
      status: string;
    }>(
      `select timezone, timezone_captured_at, status from public.students where id = $1`,
      [userA.id]
    );
    expect(studentAfterFirst.rows[0]?.timezone).toBe("America/New_York");
    expect(studentAfterFirst.rows[0]?.timezone_captured_at).not.toBeNull();
    expect(studentAfterFirst.rows[0]?.status).toBe("onboarding");

    await new Promise((resolve) => setTimeout(resolve, 15));

    // Second save supersedes first active -> expired and keeps timezone immutable.
    const secondSave = await clientA
      .rpc("save_target_goal", {
        p_role_track: "swe_tech",
        p_target_tier: "faang_big_tech",
        p_target_companies: "Google",
        p_target_date: "2099-08-20",
        p_timezone: "Europe/London",
      })
      .single();
    expect(secondSave.error).toBeNull();
    const secondGoal = secondSave.data as { id: string };
    expect(secondGoal.id).not.toBe(firstGoal.id);

    const studentAfterSecond = await db.query<{
      timezone: string;
      timezone_captured_at: string | null;
    }>(
      `select timezone, timezone_captured_at from public.students where id = $1`,
      [userA.id]
    );
    expect(studentAfterSecond.rows[0]?.timezone).toBe("America/New_York");
    expect(studentAfterSecond.rows[0]?.timezone_captured_at).toEqual(
      studentAfterFirst.rows[0]?.timezone_captured_at
    );

    const aGoalsRes = await db.query<{
      id: string;
      status: string;
      updated_at: string;
    }>(
      `select id, status, updated_at from public.target_goals where student_id = $1 order by created_at asc`,
      [userA.id]
    );
    expect(aGoalsRes.rows.map((r) => ({ id: r.id, status: r.status }))).toEqual([
      { id: firstGoal.id, status: "expired" },
      { id: secondGoal.id, status: "active" },
    ]);
    expect(new Date(aGoalsRes.rows[0]!.updated_at).getTime()).toBeGreaterThan(
      new Date(firstGoal.updated_at).getTime()
    );

    // Partial unique index forbids two active goals for the same student at DB level.
    await expect(
      db.query(
        `insert into public.target_goals (student_id, role_track, target_tier, target_date, status)
         values ($1, 'swe_tech', 'service_campus', '2099-09-01', 'active')`,
        [userA.id]
      )
    ).rejects.toThrow();

    // Student B with invalid timezone falls back to Asia/Kolkata.
    const bSave = await clientB
      .rpc("save_target_goal", {
        p_role_track: "swe_tech",
        p_target_tier: "service_campus",
        p_target_companies: "",
        p_target_date: "2099-04-01",
        p_timezone: "Mars/Olympus",
      })
      .single();
    expect(bSave.error).toBeNull();
    const bGoal = bSave.data as { id: string };

    const bStudentRes = await db.query<{ timezone: string }>(
      `select timezone from public.students where id = $1`,
      [userB.id]
    );
    expect(bStudentRes.rows[0]?.timezone).toBe("Asia/Kolkata");

    // Cross-student SELECT returns empty [] under RLS, and getTargetGoalById() logs authz_denied.
    const crossSelect = await clientA
      .from("target_goals")
      .select("*")
      .eq("id", bGoal.id);
    expect(crossSelect.error).toBeNull();
    expect(crossSelect.data).toEqual([]);

    activeServerClient = clientA;
    const ownRead = await getTargetGoalById(secondGoal.id);
    expect(ownRead.ok).toBe(true);
    if (ownRead.ok) {
      expect(ownRead.data.id).toBe(secondGoal.id);
    }

    const crossRead = await getTargetGoalById(bGoal.id);
    expect(crossRead).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });

    const auditRows = await db.query<{
      event_type: string;
      resource_type: string;
      resource_id: string;
    }>(
      `select event_type, resource_type, resource_id
       from public.audit_events
       where actor_student_id = $1 and resource_type = 'target_goal' and resource_id = $2`,
      [userA.id, bGoal.id]
    );
    expect(auditRows.rows).toEqual([
      {
        event_type: "authz_denied",
        resource_type: "target_goal",
        resource_id: bGoal.id,
      },
    ]);

    const denied = await assertStudentOwnership({
      actorStudentId: userA.id,
      ownerStudentId: userB.id,
      resourceType: "target_goal",
      resourceId: bGoal.id,
    });
    expect(denied).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });

    // Expiry on read: set Student A's active goal target_date to today in America/New_York.
    await db.query(
      `update public.target_goals
       set target_date = (now() at time zone 'America/New_York')::date
       where id = $1`,
      [secondGoal.id]
    );

    const activeAfterElapsed = await clientA
      .rpc("get_active_target_goal")
      .maybeSingle();
    expect(activeAfterElapsed.error).toBeNull();
    expect(activeAfterElapsed.data).toBeNull();

    const expiredCheck = await db.query<{ status: string }>(
      `select status from public.target_goals where id = $1`,
      [secondGoal.id]
    );
    expect(expiredCheck.rows[0]?.status).toBe("expired");
  });
});
