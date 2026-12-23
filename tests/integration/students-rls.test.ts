import { Pool } from "pg";
import { afterAll, describe, expect, test } from "vitest";
import { buildTaggedTestEmail, requireEnv } from "../helpers/env";
import {
  createTaggedTestUser,
  createTestAdminClient,
  createTestAnonClient,
  deleteTaggedTestUsers,
} from "../helpers/supabase-admin";

describe("students table, trigger, self-heal, and RLS isolation (INV-3)", () => {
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
    try {
      if (createdUserIds.length > 0) {
        const admin = createTestAdminClient();
        await deleteTaggedTestUsers(admin, createdUserIds);
      }
    } finally {
      if (pool) {
        await pool.end();
      }
    }
  });

  test("row-level security is enabled on every student-owned table in public schema", async () => {
    const db = getPool();
    const result = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `select tablename, rowsecurity
       from pg_tables
       where schemaname = 'public'
       order by tablename`
    );

    const studentsTable = result.rows.find((r) => r.tablename === "students");
    expect(studentsTable).toBeDefined();
    expect(studentsTable?.rowsecurity).toBe(true);

    for (const table of result.rows) {
      expect(table.rowsecurity).toBe(true);
    }
  });

  test("signup trigger handles first_name, given_name, full_name, and empty metadata; anon and direct writes are denied; ensure_student self-heals", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);

    const emailA = buildTaggedTestEmail(`rls-a-${runId}`);
    const emailB = buildTaggedTestEmail(`rls-b-${runId}`);
    const emailC = buildTaggedTestEmail(`rls-c-${runId}`);
    const emailD = buildTaggedTestEmail(`rls-d-${runId}`);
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
      userMetadata: { full_name: "Priya Sharma" },
    });
    createdUserIds.push(userB.id);

    const userC = await createTaggedTestUser(admin, {
      email: emailC,
      password,
      emailConfirm: true,
      userMetadata: { given_name: "Meera", full_name: "Meera Nair" },
    });
    createdUserIds.push(userC.id);

    const userD = await createTaggedTestUser(admin, {
      email: emailD,
      password,
      emailConfirm: true,
      userMetadata: {},
    });
    createdUserIds.push(userD.id);

    // Trigger creates exactly one Student row per user with expected display_name.
    const dbRows = await db.query<{
      id: string;
      display_name: string;
      status: string;
    }>(
      `select id, display_name, status
       from public.students
       where id = any($1::uuid[])`,
      [[userA.id, userB.id, userC.id, userD.id]]
    );

    expect(dbRows.rows).toHaveLength(4);
    expect(dbRows.rows.find((r) => r.id === userA.id)).toMatchObject({
      display_name: "Aarav",
      status: "onboarding",
    });
    expect(dbRows.rows.find((r) => r.id === userB.id)).toMatchObject({
      display_name: "Priya",
      status: "onboarding",
    });
    expect(dbRows.rows.find((r) => r.id === userC.id)).toMatchObject({
      display_name: "Meera",
      status: "onboarding",
    });
    expect(dbRows.rows.find((r) => r.id === userD.id)).toMatchObject({
      display_name: "",
      status: "onboarding",
    });

    // Anon client has no access to students (SELECT, INSERT, UPDATE, DELETE).
    const anonClient = createTestAnonClient();
    const anonSelect = await anonClient.from("students").select("*");
    expect(anonSelect.error).not.toBeNull();
    const anonInsert = await anonClient
      .from("students")
      .insert({ id: userA.id, display_name: "Anon" });
    expect(anonInsert.error).not.toBeNull();
    const anonUpdate = await anonClient
      .from("students")
      .update({ display_name: "Anon" })
      .eq("id", userA.id);
    expect(anonUpdate.error).not.toBeNull();
    const anonDelete = await anonClient
      .from("students")
      .delete()
      .eq("id", userA.id);
    expect(anonDelete.error).not.toBeNull();
    const anonEnsure = await anonClient.rpc("ensure_student").single();
    expect(anonEnsure.error).not.toBeNull();

    // Real authenticated session for Student A.
    const clientA = createTestAnonClient();
    const signInA = await clientA.auth.signInWithPassword({
      email: emailA,
      password,
    });
    expect(signInA.error).toBeNull();

    // Real authenticated session for Student B.
    const clientB = createTestAnonClient();
    const signInB = await clientB.auth.signInWithPassword({
      email: emailB,
      password,
    });
    expect(signInB.error).toBeNull();

    // Cross-student denial: Student A asking for Student B's row gets empty data.
    const crossRead = await clientA
      .from("students")
      .select("*")
      .eq("id", userB.id);
    expect(crossRead.error).toBeNull();
    expect(crossRead.data).toEqual([]);

    // Student A can read only own row.
    const ownRead = await clientA.from("students").select("*");
    expect(ownRead.error).toBeNull();
    expect(ownRead.data).toHaveLength(1);
    expect(ownRead.data?.[0]?.id).toBe(userA.id);

    // Student A cannot mutate students directly via REST API (INSERT, UPDATE, DELETE) (AD-8).
    const directInsert = await clientA
      .from("students")
      .insert({ id: userA.id, display_name: "Tampered" });
    expect(directInsert.error).not.toBeNull();

    const directUpdate = await clientA
      .from("students")
      .update({ display_name: "Tampered" })
      .eq("id", userA.id);
    expect(directUpdate.error).not.toBeNull();

    const directDelete = await clientA
      .from("students")
      .delete()
      .eq("id", userA.id);
    expect(directDelete.error).not.toBeNull();

    // Missing Student row self-heal via ensure_student().
    await db.query(`delete from public.students where id = $1`, [userA.id]);
    const afterDelete = await clientA
      .from("students")
      .select("*")
      .eq("id", userA.id);
    expect(afterDelete.data).toEqual([]);

    const ensured = await clientA.rpc("ensure_student").single();
    expect(ensured.error).toBeNull();
    expect(ensured.data).toMatchObject({
      id: userA.id,
      display_name: "Aarav",
      status: "onboarding",
    });

    // Self-heal also extracts display_name from full_name and handles empty metadata.
    await db.query(`delete from public.students where id = $1`, [userB.id]);
    const ensuredB = await clientB.rpc("ensure_student").single();
    expect(ensuredB.error).toBeNull();
    expect(ensuredB.data).toMatchObject({
      id: userB.id,
      display_name: "Priya",
      status: "onboarding",
    });

    const clientD = createTestAnonClient();
    const signInD = await clientD.auth.signInWithPassword({
      email: emailD,
      password,
    });
    expect(signInD.error).toBeNull();
    await db.query(`delete from public.students where id = $1`, [userD.id]);
    const ensuredD = await clientD.rpc("ensure_student").single();
    expect(ensuredD.error).toBeNull();
    expect(ensuredD.data).toMatchObject({
      id: userD.id,
      display_name: "",
      status: "onboarding",
    });
  });
});
