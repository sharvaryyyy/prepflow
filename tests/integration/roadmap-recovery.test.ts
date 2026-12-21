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

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (!activeServerClient) {
      throw new Error("activeServerClient not initialized");
    }
    return activeServerClient;
  },
}));

import { saveTargetGoalAction } from "@/modules/onboarding/actions";
import {
  enqueueRecovery,
  getMyActiveRoadmap,
  getWeakTopicFlagById,
  listMyOpenWeakTopicFlags,
} from "@/modules/roadmap";
import { toggleRoadmapMilestoneAction } from "@/modules/roadmap/actions";

describe("weak_topic_flags, enqueueRecovery, set_roadmap_item_mastery, RLS, and INV-3", () => {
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

  test("RLS is enabled with SELECT-only access and RPCs reject unauthenticated callers", async () => {
    const db = getPool();
    const rlsRes = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `select tablename, rowsecurity
       from pg_tables
       where schemaname = 'public'
         and tablename = 'weak_topic_flags'`
    );
    expect(rlsRes.rows).toEqual([
      { tablename: "weak_topic_flags", rowsecurity: true },
    ]);

    const anonClient = createTestAnonClient();
    const anonSelect = await anonClient.from("weak_topic_flags").select("*");
    expect(anonSelect.error).not.toBeNull();

    const anonEnqueue = await anonClient.rpc("enqueue_weak_topic_recovery", {
      p_topic_module_id: "core-cs-os",
      p_source_mock_attempt_id: null,
    });
    expect(anonEnqueue.error?.code).toBe("42501");

    const anonMastery = await anonClient.rpc("set_roadmap_item_mastery", {
      p_roadmap_item_id: "11111111-1111-1111-1111-111111111111",
      p_mastered: true,
    });
    expect(anonMastery.error?.code).toBe("42501");
  });

  test("end-to-end recovery queueing, deduplication, reopen mastered, missing module insert, mastery toggle, and INV-3 ownership", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);
    const password = `TestPass!${runId}`;

    const emailA = buildTaggedTestEmail(`recovery-a-${runId}`);
    const emailB = buildTaggedTestEmail(`recovery-b-${runId}`);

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

    const clientA = createTestAnonClient();
    await clientA.auth.signInWithPassword({ email: emailA, password });

    const clientB = createTestAnonClient();
    await clientB.auth.signInWithPassword({ email: emailB, password });

    // Authenticated client cannot insert/update/delete weak_topic_flags directly (SELECT-only RLS).
    const directInsert = await clientA.from("weak_topic_flags").insert({
      student_id: userA.id,
      topic_module_id: "core-cs-os",
    });
    expect(directInsert.error).not.toBeNull();

    // Unauthenticated app-layer calls return UNAUTHORIZED.
    const unauthClient = createTestAnonClient();
    activeServerClient = unauthClient;
    const unauthEnqueue = await enqueueRecovery({ topicModuleId: "core-cs-os" });
    expect(unauthEnqueue.ok).toBe(false);
    if (!unauthEnqueue.ok) {
      expect(unauthEnqueue.error.code).toBe("UNAUTHORIZED");
    }
    const unauthFlags = await listMyOpenWeakTopicFlags();
    expect(unauthFlags.ok).toBe(false);
    if (!unauthFlags.ok) {
      expect(unauthFlags.error.code).toBe("UNAUTHORIZED");
    }
    const unauthToggle = await toggleRoadmapMilestoneAction({
      roadmapItemId: "11111111-1111-1111-1111-111111111111",
      mastered: true,
    });
    expect(unauthToggle.ok).toBe(false);
    if (!unauthToggle.ok) {
      expect(unauthToggle.error.code).toBe("UNAUTHORIZED");
    }

    // Student A without active roadmap gets VALIDATION_ERROR on enqueueRecovery.
    activeServerClient = clientA;
    const noRoadmapRes = await enqueueRecovery({ topicModuleId: "core-cs-os" });
    expect(noRoadmapRes.ok).toBe(false);
    if (!noRoadmapRes.ok) {
      expect(noRoadmapRes.error.code).toBe("VALIDATION_ERROR");
    }

    // Student A saves goal -> 19-item roadmap generated.
    const goalRes = await saveTargetGoalAction({
      roleTrack: "swe_tech",
      targetTier: "faang_big_tech",
      targetCompanies: "Google",
      targetDate: "2099-06-01",
      timezone: "Asia/Kolkata",
    });
    expect(goalRes.ok).toBe(true);

    // Invalid/non-existent and archived topics fail with VALIDATION_ERROR.
    const badTopicRes = await enqueueRecovery({
      topicModuleId: "does-not-exist",
    });
    expect(badTopicRes.ok).toBe(false);
    if (!badTopicRes.ok) {
      expect(badTopicRes.error.code).toBe("VALIDATION_ERROR");
    }

    const archivedTopicId = `archived-topic-${runId}`;
    await db.query(
      `insert into public.topic_modules (id, category, title, description, sort_order, estimated_minutes, status, archived_at, source, license)
       values ($1, 'dsa', 'Archived Topic', 'Old', 999, 30, 'archived', now(), 'Test', 'CC-BY-4.0')`,
      [archivedTopicId]
    );
    const archivedTopicRes = await enqueueRecovery({
      topicModuleId: archivedTopicId,
    });
    expect(archivedTopicRes.ok).toBe(false);
    if (!archivedTopicRes.ok) {
      expect(archivedTopicRes.error.code).toBe("VALIDATION_ERROR");
    }
    await db.query(`delete from public.topic_modules where id = $1`, [
      archivedTopicId,
    ]);

    // 1. Flag core-cs-os with non-null sourceMockAttemptId -> moves to position 1 ('available', 'mock_weak'), persists source_mock_attempt_id, emits telemetry once.
    const sourceMockAttemptId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const firstRecovery = await enqueueRecovery({
      topicModuleId: "core-cs-os",
      sourceMockAttemptId,
    });
    expect(firstRecovery.ok).toBe(true);
    if (!firstRecovery.ok) return;

    expect(firstRecovery.data.deduplicated).toBe(false);
    expect(firstRecovery.data.flag.source_mock_attempt_id).toBe(
      sourceMockAttemptId
    );
    expect(firstRecovery.data.roadmapItem.position).toBe(1);
    expect(firstRecovery.data.roadmapItem.status).toBe("available");
    expect(firstRecovery.data.roadmapItem.priority_source).toBe("mock_weak");

    // Owner read via getWeakTopicFlagById succeeds.
    const ownerFlagRead = await getWeakTopicFlagById(firstRecovery.data.flag.id);
    expect(ownerFlagRead.ok).toBe(true);
    if (ownerFlagRead.ok) {
      expect(ownerFlagRead.data.id).toBe(firstRecovery.data.flag.id);
      expect(ownerFlagRead.data.source_mock_attempt_id).toBe(
        sourceMockAttemptId
      );
    }

    // 2. Flag another topic (pushes core-cs-os to pos 2), then duplicate enqueueRecovery for core-cs-os -> re-promotes to position 1 with deduplicated: true and single open flag.
    const otherFlag = await enqueueRecovery({ topicModuleId: "dsa-binary-search" });
    expect(otherFlag.ok).toBe(true);

    const dupRecovery = await enqueueRecovery({ topicModuleId: "core-cs-os" });
    expect(dupRecovery.ok).toBe(true);
    if (!dupRecovery.ok) return;

    expect(dupRecovery.data.deduplicated).toBe(true);
    expect(dupRecovery.data.flag.id).toBe(firstRecovery.data.flag.id);
    expect(dupRecovery.data.roadmapItem.position).toBe(1);

    const openFlagsA = await listMyOpenWeakTopicFlags();
    expect(openFlagsA.ok).toBe(true);
    if (openFlagsA.ok) {
      expect(openFlagsA.data).toHaveLength(2);
      expect(openFlagsA.data.filter((f) => f.topic_module_id === "core-cs-os")).toHaveLength(1);
    }

    const telemetryRes = await db.query<{ count: string }>(
      `select count(*)::text as count
       from public.events
       where student_id = $1 and name = 'weak_topic_flagged'`,
      [userA.id]
    );
    expect(Number(telemetryRes.rows[0]?.count)).toBe(2);

    const roadmapAfterFlag = await getMyActiveRoadmap();
    expect(roadmapAfterFlag.ok).toBe(true);
    if (!roadmapAfterFlag.ok || !roadmapAfterFlag.data) return;

    expect(roadmapAfterFlag.data.items).toHaveLength(19);
    expect(roadmapAfterFlag.data.items[0]?.topic_module_id).toBe("core-cs-os");
    expect(roadmapAfterFlag.data.items.map((i) => i.position)).toEqual(
      Array.from({ length: 19 }, (_, idx) => idx + 1)
    );

    // 3. Toggle core-cs-os mastered -> sets status = 'mastered' and resolves open WeakTopicFlag; unmaster round-trip sets status = 'available'.
    const osItemId = roadmapAfterFlag.data.items[0]!.id;
    const markMastered = await toggleRoadmapMilestoneAction({
      roadmapItemId: osItemId,
      mastered: true,
    });
    expect(markMastered.ok).toBe(true);
    if (markMastered.ok) {
      expect(markMastered.data.status).toBe("mastered");
    }

    const unmarkMastered = await toggleRoadmapMilestoneAction({
      roadmapItemId: osItemId,
      mastered: false,
    });
    expect(unmarkMastered.ok).toBe(true);
    if (unmarkMastered.ok) {
      expect(unmarkMastered.data.status).toBe("available");
    }

    const reMaster = await toggleRoadmapMilestoneAction({
      roadmapItemId: osItemId,
      mastered: true,
    });
    expect(reMaster.ok).toBe(true);

    const resolvedFlags = await listMyOpenWeakTopicFlags();
    expect(resolvedFlags.ok).toBe(true);
    if (resolvedFlags.ok) {
      expect(
        resolvedFlags.data.some((f) => f.topic_module_id === "core-cs-os")
      ).toBe(false);
    }

    // 4. Re-flagging mastered topic reopens it to 'available', 'mock_weak' at position 1 with a new open flag.
    const secondTopicId = roadmapAfterFlag.data.items[3]!.topic_module_id;
    await enqueueRecovery({ topicModuleId: secondTopicId });
    const reopenMastered = await enqueueRecovery({
      topicModuleId: "core-cs-os",
    });
    expect(reopenMastered.ok).toBe(true);
    if (reopenMastered.ok) {
      expect(reopenMastered.data.deduplicated).toBe(false);
      expect(reopenMastered.data.flag.id).not.toBe(firstRecovery.data.flag.id);
      expect(reopenMastered.data.roadmapItem.status).toBe("available");
      expect(reopenMastered.data.roadmapItem.priority_source).toBe("mock_weak");
      expect(reopenMastered.data.roadmapItem.position).toBe(1);
    }

    // 5. Missing roadmap_item for a published module is inserted at position 1 shifting others +1.
    await db.query(
      `delete from public.roadmap_items
       where roadmap_id = $1 and topic_module_id = $2`,
      [roadmapAfterFlag.data.roadmap.id, "dsa-graphs"]
    );
    const missingInsert = await enqueueRecovery({ topicModuleId: "dsa-graphs" });
    expect(missingInsert.ok).toBe(true);
    if (missingInsert.ok) {
      expect(missingInsert.data.roadmapItem.position).toBe(1);
      expect(missingInsert.data.roadmapItem.status).toBe("available");
      expect(missingInsert.data.roadmapItem.priority_source).toBe("mock_weak");
    }

    // 6. Locked item cannot be toggled via set_roadmap_item_mastery.
    const lockedItemId = roadmapAfterFlag.data.items[5]!.id;
    await db.query(
      `update public.roadmap_items set status = 'locked' where id = $1`,
      [lockedItemId]
    );
    const toggleLocked = await toggleRoadmapMilestoneAction({
      roadmapItemId: lockedItemId,
      mastered: true,
    });
    expect(toggleLocked.ok).toBe(false);
    if (!toggleLocked.ok) {
      expect(toggleLocked.error.code).toBe("VALIDATION_ERROR");
    }

    // 7. INV-3: Student B cannot read Student A's WeakTopicFlag or toggle Student A's RoadmapItem.
    activeServerClient = clientB;
    const crossFlagRes = await getWeakTopicFlagById(firstRecovery.data.flag.id);
    expect(crossFlagRes).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    const badFlagRes = await getWeakTopicFlagById("bad-flag-id");
    expect(badFlagRes).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    const crossToggleRes = await toggleRoadmapMilestoneAction({
      roadmapItemId: osItemId,
      mastered: false,
    });
    expect(crossToggleRes.ok).toBe(false);
    if (!crossToggleRes.ok) {
      expect(crossToggleRes.error.code).toBe("VALIDATION_ERROR");
    }

    const auditRows = await db.query<{
      resource_type: string;
      resource_id: string;
    }>(
      `select resource_type, resource_id
       from public.audit_events
       where actor_student_id = $1
       order by occurred_at asc`,
      [userB.id]
    );
    expect(auditRows.rows).toEqual([
      { resource_type: "weak_topic_flag", resource_id: firstRecovery.data.flag.id },
      { resource_type: "weak_topic_flag", resource_id: "bad-flag-id" },
    ]);
  });
});
