import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool } from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import {
  CANONICAL_ANSWER_KEYS,
  CANONICAL_PRACTICE_ITEMS,
  CANONICAL_TOPIC_MODULES,
  MAX_DIAGNOSTIC_DURATION_SECONDS,
  seedCanonicalContent,
} from "../../supabase/seed/canonical-content";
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

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (!activeServerClient) {
      throw new Error("activeServerClient is not configured in integration test");
    }
    return activeServerClient;
  },
}));

import {
  getPracticeItemById,
  listDiagnosticPracticeItems,
  listPracticeCatalog,
} from "@/modules/practice";
import { listTopicModules } from "@/modules/roadmap";

describe("content taxonomy, canonical seed idempotency, RLS, and answer-key isolation (AD-6, AD-8, AD-15)", () => {
  const createdUserIds: string[] = [];
  const taggedTopicIds: string[] = [];
  const taggedItemIds: string[] = [];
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
    activeServerClient = null;

    if (taggedItemIds.length > 0 || taggedTopicIds.length > 0 || pool !== null) {
      const db = getPool();

      if (taggedItemIds.length > 0) {
        await db.query(
          `delete from public.practice_item_answer_keys where practice_item_id = any($1::text[])`,
          [taggedItemIds]
        );
        await db.query(
          `delete from public.practice_items where id = any($1::text[])`,
          [taggedItemIds]
        );
      }

      if (taggedTopicIds.length > 0) {
        await db.query(
          `delete from public.topic_modules where id = any($1::text[])`,
          [taggedTopicIds]
        );
      }

      if (pool) {
        await pool.end();
      }
    }

    if (createdUserIds.length > 0) {
      const admin = createTestAdminClient();
      await deleteTaggedTestUsers(admin, createdUserIds);
    }
  });

  test("RLS is enabled on topic_modules, practice_items, and practice_item_answer_keys", async () => {
    const db = getPool();
    const result = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `select tablename, rowsecurity
       from pg_tables
       where schemaname = 'public'
         and tablename in ('topic_modules', 'practice_items', 'practice_item_answer_keys')
       order by tablename`
    );

    expect(result.rows).toEqual([
      { tablename: "practice_item_answer_keys", rowsecurity: true },
      { tablename: "practice_items", rowsecurity: true },
      { tablename: "topic_modules", rowsecurity: true },
    ]);
  });

  test("seedCanonicalContent is idempotent and enforces provenance, taxonomy tags, and <= 10-minute diagnostic set", async () => {
    const admin = createTestAdminClient();
    const db = getPool();

    const first = await seedCanonicalContent({ client: admin });
    const countsAfterFirst = await db.query<{
      topics: string;
      items: string;
      keys: string;
    }>(
      `select
         (select count(*) from public.topic_modules)::text as topics,
         (select count(*) from public.practice_items)::text as items,
         (select count(*) from public.practice_item_answer_keys)::text as keys`
    );

    const second = await seedCanonicalContent({ client: admin });
    const countsAfterSecond = await db.query<{
      topics: string;
      items: string;
      keys: string;
    }>(
      `select
         (select count(*) from public.topic_modules)::text as topics,
         (select count(*) from public.practice_items)::text as items,
         (select count(*) from public.practice_item_answer_keys)::text as keys`
    );

    expect(first).toEqual(second);
    expect(countsAfterFirst.rows[0]).toEqual(countsAfterSecond.rows[0]);
    expect(Number(countsAfterSecond.rows[0]?.topics)).toBeGreaterThanOrEqual(
      CANONICAL_TOPIC_MODULES.length
    );
    expect(Number(countsAfterSecond.rows[0]?.items)).toBeGreaterThanOrEqual(
      CANONICAL_PRACTICE_ITEMS.length
    );
    expect(Number(countsAfterSecond.rows[0]?.keys)).toBeGreaterThanOrEqual(
      CANONICAL_ANSWER_KEYS.length
    );

    const diagnosticSummary = await db.query<{
      item_count: string;
      total_seconds: string;
      categories: string[];
      difficulties: string[];
    }>(
      `select
         count(*)::text as item_count,
         coalesce(sum(pi.estimated_seconds), 0)::text as total_seconds,
         array_agg(distinct tm.category order by tm.category) as categories,
         array_agg(distinct pi.difficulty order by pi.difficulty) as difficulties
       from public.practice_items pi
       join public.topic_modules tm on tm.id = pi.topic_module_id
       where pi.is_diagnostic = true
         and pi.status = 'published'
         and pi.archived_at is null
         and tm.status = 'published'
         and tm.archived_at is null`
    );

    const row = diagnosticSummary.rows[0]!;
    expect(Number(row.item_count)).toBeGreaterThanOrEqual(5);
    expect(Number(row.total_seconds)).toBeLessThanOrEqual(
      MAX_DIAGNOSTIC_DURATION_SECONDS
    );
    expect(row.categories).toEqual(["aptitude", "core_cs", "dsa"]);
    expect(row.difficulties).toEqual(["easy", "hard", "medium"]);
  });

  test("enforces anon denial, authenticated SELECT-only on content, answer-key isolation, archived hiding, and SQL constraints", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);

    await seedCanonicalContent({ client: admin });

    const email = buildTaggedTestEmail(`taxonomy-${runId}`);
    const password = `TestPass!${runId}`;
    const user = await createTaggedTestUser(admin, {
      email,
      password,
      emailConfirm: true,
      userMetadata: { first_name: "Aarav" },
    });
    createdUserIds.push(user.id);

    // Anon client has zero access to all 3 content/answer-key tables.
    const anonClient = createTestAnonClient();
    for (const table of [
      "topic_modules",
      "practice_items",
      "practice_item_answer_keys",
    ] as const) {
      const sel = await anonClient.from(table).select("*");
      expect(sel.error).not.toBeNull();
      expect(sel.error?.code).toBe("42501");

      const ins = await anonClient.from(table).insert({ id: `anon-${runId}` });
      expect(ins.error).not.toBeNull();
    }

    // Authenticated confirmed student can SELECT published content without answer keys,
    // cannot write content, and cannot access practice_item_answer_keys at all.
    const studentClient = createTestAnonClient();
    const signIn = await studentClient.auth.signInWithPassword({
      email,
      password,
    });
    expect(signIn.error).toBeNull();

    const topicsRes = await studentClient
      .from("topic_modules")
      .select("id, category, title, sort_order, status, archived_at, source, license")
      .order("sort_order", { ascending: true });
    expect(topicsRes.error).toBeNull();
    expect(topicsRes.data?.length).toBeGreaterThanOrEqual(
      CANONICAL_TOPIC_MODULES.length
    );

    const itemsRes = await studentClient
      .from("practice_items")
      .select(
        "id, topic_module_id, title, prompt, format, difficulty, is_diagnostic, diagnostic_order, estimated_seconds, options, status, archived_at, source, license"
      )
      .eq("is_diagnostic", true)
      .order("diagnostic_order", { ascending: true });
    expect(itemsRes.error).toBeNull();
    expect(itemsRes.data?.length).toBeGreaterThanOrEqual(5);

    for (const table of ["topic_modules", "practice_items"] as const) {
      const ins = await studentClient.from(table).insert({ id: `stu-${runId}` });
      expect(ins.error).not.toBeNull();
      expect(ins.error?.code).toBe("42501");

      const upd = await studentClient
        .from(table)
        .update({ title: "Tampered" })
        .eq("id", "dsa-arrays-hashing");
      expect(upd.error).not.toBeNull();
      expect(upd.error?.code).toBe("42501");

      const del = await studentClient
        .from(table)
        .delete()
        .eq("id", "dsa-arrays-hashing");
      expect(del.error).not.toBeNull();
      expect(del.error?.code).toBe("42501");
    }

    const keySel = await studentClient
      .from("practice_item_answer_keys")
      .select("*");
    expect(keySel.error).not.toBeNull();
    expect(keySel.error?.code).toBe("42501");

    const keyIns = await studentClient
      .from("practice_item_answer_keys")
      .insert({ id: `stu-key-${runId}` });
    expect(keyIns.error).not.toBeNull();
    expect(keyIns.error?.code).toBe("42501");

    // Archived topic and archived item remain in DB but are hidden from student reads.
    const archivedTopicId = `test-archived-topic-${runId}`;
    const archivedItemId = `test-archived-item-${runId}`;
    const itemUnderArchivedTopicId = `test-archived-topic-item-${runId}`;
    taggedTopicIds.push(archivedTopicId);
    taggedItemIds.push(archivedItemId, itemUnderArchivedTopicId);

    await db.query(
      `insert into public.topic_modules (id, category, title, sort_order, status, archived_at, source, license)
       values ($1, 'dsa', 'Archived Test Topic', 9999, 'archived', now(), 'PrepFlow Test', 'CC-BY-4.0')`,
      [archivedTopicId]
    );

    await db.query(
      `insert into public.practice_items (id, topic_module_id, title, prompt, format, difficulty, is_diagnostic, diagnostic_order, estimated_seconds, options, status, archived_at, source, license)
       values
         ($1, 'dsa-arrays-hashing', 'Archived Item', 'Archived prompt', 'mcq', 'easy', true, 998, 30, '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb, 'archived', now(), 'PrepFlow Test', 'CC-BY-4.0'),
         ($2, $3, 'Item Under Archived Topic', 'Hidden prompt', 'mcq', 'easy', true, 999, 30, '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb, 'published', null, 'PrepFlow Test', 'CC-BY-4.0')`,
      [archivedItemId, itemUnderArchivedTopicId, archivedTopicId]
    );

    const visibleTopics = await studentClient
      .from("topic_modules")
      .select("id")
      .eq("id", archivedTopicId);
    expect(visibleTopics.error).toBeNull();
    expect(visibleTopics.data).toEqual([]);

    const visibleItems = await studentClient
      .from("practice_items")
      .select("id")
      .in("id", [archivedItemId, itemUnderArchivedTopicId]);
    expect(visibleItems.error).toBeNull();
    expect(visibleItems.data).toEqual([]);

    // SQL CHECK (23514) and FK (23503) constraints reject invalid provenance and tags.
    await expect(
      db.query(
        `insert into public.topic_modules (id, category, title, sort_order, source, license)
         values ($1, 'dsa', 'Blank Source', 9998, '   ', 'CC-BY-4.0')`,
        [`test-bad-source-${runId}`]
      )
    ).rejects.toMatchObject({ code: "23514" });

    await expect(
      db.query(
        `insert into public.practice_items (id, topic_module_id, title, prompt, format, difficulty, estimated_seconds, options, source, license)
         values ($1, 'missing-topic-module', 'Bad FK', 'Prompt', 'mcq', 'easy', 30, '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb, 'PrepFlow Test', 'CC-BY-4.0')`,
        [`test-bad-fk-${runId}`]
      )
    ).rejects.toMatchObject({ code: "23503" });

    await expect(
      db.query(
        `insert into public.practice_items (id, topic_module_id, title, prompt, format, difficulty, estimated_seconds, options, source, license)
         values ($1, 'dsa-arrays-hashing', 'Bad Difficulty', 'Prompt', 'mcq', 'expert', 30, '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb, 'PrepFlow Test', 'CC-BY-4.0')`,
        [`test-bad-diff-${runId}`]
      )
    ).rejects.toMatchObject({ code: "23514" });

    // Server read services listTopicModules() and listDiagnosticPracticeItems() against live Supabase.
    activeServerClient = studentClient;

    const listedTopics = await listTopicModules();
    expect(listedTopics.ok).toBe(true);
    if (listedTopics.ok) {
      const ids = listedTopics.data.map((m) => m.id);
      expect(ids.length).toBeGreaterThanOrEqual(CANONICAL_TOPIC_MODULES.length);
      expect(ids).not.toContain(archivedTopicId);
      for (let i = 1; i < listedTopics.data.length; i += 1) {
        const prev = listedTopics.data[i - 1]!;
        const curr = listedTopics.data[i]!;
        expect(prev.sort_order).toBeLessThanOrEqual(curr.sort_order);
      }
    }

    const listedDsaTopics = await listTopicModules({ category: "dsa" });
    expect(listedDsaTopics.ok).toBe(true);
    if (listedDsaTopics.ok) {
      expect(listedDsaTopics.data.every((m) => m.category === "dsa")).toBe(true);
    }

    const listedItems = await listDiagnosticPracticeItems();
    expect(listedItems.ok).toBe(true);
    if (listedItems.ok) {
      const ids = listedItems.data.map((item) => item.id);
      expect(ids.length).toBeGreaterThanOrEqual(5);
      expect(ids).not.toContain(archivedItemId);
      expect(ids).not.toContain(itemUnderArchivedTopicId);
      for (const item of listedItems.data) {
        expect(item).not.toHaveProperty("correct_option_id");
        expect(item).not.toHaveProperty("reference_solution");
        expect(item).not.toHaveProperty("explanation");
      }
    }

    const catalogRes = await listPracticeCatalog({ category: "dsa" });
    expect(catalogRes.ok).toBe(true);
    if (catalogRes.ok) {
      expect(catalogRes.data.entries.length).toBeGreaterThan(0);
      expect(catalogRes.data.entries.every((e) => !e.item.is_diagnostic)).toBe(
        true
      );
      expect(catalogRes.data.entries.every((e) => e.topic.category === "dsa")).toBe(
        true
      );
      expect(
        catalogRes.data.entries.every((e) => e.solveStatus === "unsolved")
      ).toBe(true);
      for (const entry of catalogRes.data.entries) {
        expect(entry.item).not.toHaveProperty("correct_option_id");
        expect(entry.item).not.toHaveProperty("reference_solution");
        expect(entry.item).not.toHaveProperty("explanation");
      }
    }

    const sampleNonDiag = CANONICAL_PRACTICE_ITEMS.find((i) => !i.is_diagnostic)!;
    const itemById = await getPracticeItemById(sampleNonDiag.id);
    expect(itemById.ok).toBe(true);
    if (itemById.ok) {
      expect(itemById.data.id).toBe(sampleNonDiag.id);
      expect(itemById.data).not.toHaveProperty("reference_solution");
    }

    const archivedById = await getPracticeItemById(archivedItemId);
    expect(archivedById).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Practice problem not found." },
    });

    // Unauthenticated caller via anonClient gets UNAUTHORIZED from practice read services.
    activeServerClient = anonClient;
    const unauthTopics = await listTopicModules();
    expect(unauthTopics.ok).toBe(false);
    if (!unauthTopics.ok) {
      expect(unauthTopics.error.code).toBe("UNAUTHORIZED");
    }

    const unauthItems = await listDiagnosticPracticeItems();
    expect(unauthItems.ok).toBe(false);
    if (!unauthItems.ok) {
      expect(unauthItems.error.code).toBe("UNAUTHORIZED");
    }

    const unauthCatalog = await listPracticeCatalog();
    expect(unauthCatalog.ok).toBe(false);
    if (!unauthCatalog.ok) {
      expect(unauthCatalog.error.code).toBe("UNAUTHORIZED");
    }

    const unauthItemById = await getPracticeItemById(sampleNonDiag.id);
    expect(unauthItemById.ok).toBe(false);
    if (!unauthItemById.ok) {
      expect(unauthItemById.error.code).toBe("UNAUTHORIZED");
    }
  });
});
