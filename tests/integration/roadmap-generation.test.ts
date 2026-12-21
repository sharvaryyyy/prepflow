import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool } from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import {
  CANONICAL_ANSWER_KEYS,
  CANONICAL_PRACTICE_ITEMS,
  CANONICAL_TOPIC_MODULES,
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

import {
  saveTargetGoalAction,
  skipDiagnosticAction,
  submitDiagnosticAction,
} from "@/modules/onboarding/actions";
import {
  ensureMyRoadmap,
  getMyActiveRoadmap,
  getRoadmapById,
  getRoadmapItemById,
} from "@/modules/roadmap";

describe("roadmap generation, prioritization, RLS, RPC validation, mastered preservation, and authz audit", () => {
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

  test("RLS is enabled with SELECT-only access and commit_student_roadmap enforces auth and payload invariants", async () => {
    const db = getPool();
    const rlsRes = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `select tablename, rowsecurity
       from pg_tables
       where schemaname = 'public'
         and tablename in ('roadmaps', 'roadmap_items')
       order by tablename`
    );

    expect(rlsRes.rows).toEqual([
      { tablename: "roadmap_items", rowsecurity: true },
      { tablename: "roadmaps", rowsecurity: true },
    ]);

    const anonClient = createTestAnonClient();
    for (const table of ["roadmaps", "roadmap_items"] as const) {
      const sel = await anonClient.from(table).select("*");
      expect(sel.error).not.toBeNull();
    }

    const anonRpc = await anonClient.rpc("commit_student_roadmap", {
      p_target_goal_id: "11111111-1111-1111-1111-111111111111",
      p_generation_mode: "default",
      p_items: [],
    });
    expect(anonRpc.error?.code).toBe("42501");
  });

  test("end-to-end roadmap generation across goal save, diagnostic upgrade, self-rating skip, mastered preservation, idempotency, and INV-3 ownership", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);
    const password = `TestPass!${runId}`;

    const emailA = buildTaggedTestEmail(`roadmap-a-${runId}`);
    const emailB = buildTaggedTestEmail(`roadmap-b-${runId}`);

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

    // Authenticated client cannot insert/update/delete directly into roadmaps or roadmap_items (SELECT-only RLS).
    const directInsert = await clientA.from("roadmaps").insert({
      student_id: userA.id,
      target_goal_id: "11111111-1111-1111-1111-111111111111",
      generation_mode: "default",
    });
    expect(directInsert.error).not.toBeNull();

    const directItemInsert = await clientA.from("roadmap_items").insert({
      roadmap_id: "11111111-1111-1111-1111-111111111111",
      student_id: userA.id,
      topic_module_id: "dsa-basics-complexity",
      position: 1,
      status: "available",
      priority_source: "default",
    });
    expect(directItemInsert.error).not.toBeNull();

    // Unconfirmed user cannot call commit_student_roadmap (42501).
    const unconfirmedEmail = buildTaggedTestEmail(`roadmap-unconf-${runId}`);
    const unconfirmedUser = await createTaggedTestUser(admin, {
      email: unconfirmedEmail,
      password,
      emailConfirm: false,
      userMetadata: { first_name: "Unconfirmed" },
    });
    createdUserIds.push(unconfirmedUser.id);
    const unconfirmedClient = createTestAnonClient();
    await unconfirmedClient.auth.signInWithPassword({
      email: unconfirmedEmail,
      password,
    });
    const unconfirmedRpc = await unconfirmedClient.rpc("commit_student_roadmap", {
      p_target_goal_id: "11111111-1111-1111-1111-111111111111",
      p_generation_mode: "default",
      p_items: [],
    });
    expect(unconfirmedRpc.error?.code).toBe("42501");

    // 1. Student A saves a faang_big_tech goal -> auto-generates 19-item default roadmap.
    activeServerClient = clientA;
    const goalARes = await saveTargetGoalAction({
      roleTrack: "swe_tech",
      targetTier: "faang_big_tech",
      targetCompanies: "Google",
      targetDate: "2099-06-01",
      timezone: "Asia/Kolkata",
    });
    expect(goalARes.ok).toBe(true);
    if (!goalARes.ok) return;

    const initialRoadmap = await getMyActiveRoadmap();
    expect(initialRoadmap.ok).toBe(true);
    if (!initialRoadmap.ok || !initialRoadmap.data) return;

    expect(initialRoadmap.data.roadmap.generation_mode).toBe("default");
    expect(initialRoadmap.data.roadmap.target_goal_id).toBe(goalARes.data.id);
    expect(initialRoadmap.data.items).toHaveLength(19);
    expect(initialRoadmap.data.items[0]?.topic.category).toBe("dsa");
    expect(initialRoadmap.data.items[18]?.topic.category).toBe("aptitude");
    expect(
      initialRoadmap.data.items.every(
        (i) => i.status === "available" && i.priority_source === "default"
      )
    ).toBe(true);

    // Invalid RPC payloads fail with SQL 22023.
    const badPayloadRpc = await clientA.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: [
        {
          topic_module_id: "dsa-basics-complexity",
          position: 1,
          priority_source: "default",
          status: "available",
        },
      ],
    });
    expect(badPayloadRpc.error?.code).toBe("22023");

    const baseFullItems = CANONICAL_TOPIC_MODULES.map((m, idx) => ({
      topic_module_id: m.id,
      position: idx + 1,
      priority_source: "default",
    }));

    // >9-digit position fails with 22023 instead of 22003 integer overflow.
    const overflowPosItems = baseFullItems.map((item, idx) =>
      idx === 0 ? { ...item, position: 1234567890 } : item
    );
    const overflowRpc = await clientA.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: overflowPosItems,
    });
    expect(overflowRpc.error?.code).toBe("22023");

    // Duplicate topic_module_id fails with 22023.
    const dupTopicItems = baseFullItems.map((item, idx) =>
      idx === 1 ? { ...item, topic_module_id: baseFullItems[0]!.topic_module_id } : item
    );
    const dupTopicRpc = await clientA.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: dupTopicItems,
    });
    expect(dupTopicRpc.error?.code).toBe("22023");

    // Duplicate position fails with 22023.
    const dupPosItems = baseFullItems.map((item, idx) =>
      idx === 1 ? { ...item, position: 1 } : item
    );
    const dupPosRpc = await clientA.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: dupPosItems,
    });
    expect(dupPosRpc.error?.code).toBe("22023");

    // Forged priority_source ('mock_weak') fails with 22023.
    const forgedWeakItems = baseFullItems.map((item, idx) =>
      idx === 0 ? { ...item, priority_source: "mock_weak" } : item
    );
    const forgedWeakRpc = await clientA.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: forgedWeakItems,
    });
    expect(forgedWeakRpc.error?.code).toBe("22023");

    // 2. Idempotent ensureMyRoadmap does not churn generated_at or duplicate items.
    const ensured = await ensureMyRoadmap({ activeGoal: goalARes.data });
    expect(ensured.ok).toBe(true);
    if (ensured.ok && ensured.data) {
      expect(ensured.data.roadmap.id).toBe(initialRoadmap.data.roadmap.id);
      expect(ensured.data.roadmap.generated_at).toBe(
        initialRoadmap.data.roadmap.generated_at
      );
    }

    // Client-supplied 'mastered' / 'locked' status is ignored by commit_student_roadmap.
    const forgedStatusItems = baseFullItems.map((item, idx) =>
      idx === 0
        ? { ...item, status: "mastered" }
        : idx === 1
          ? { ...item, status: "locked" }
          : item
    );
    const forgedStatusRpc = await clientA.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: forgedStatusItems,
    });
    expect(forgedStatusRpc.error).toBeNull();
    const forgedPayload = forgedStatusRpc.data as {
      items: Array<{ status: string }>;
    };
    expect(forgedPayload.items.every((i) => i.status === "available")).toBe(true);

    // Cross-student target_goal_id fails with 22023.
    const crossStudentGoalRpc = await clientB.rpc("commit_student_roadmap", {
      p_target_goal_id: goalARes.data.id,
      p_generation_mode: "default",
      p_items: baseFullItems,
    });
    expect(crossStudentGoalRpc.error?.code).toBe("22023");

    // Direct update/delete on roadmap_items is denied by SELECT-only RLS.
    const aFirstItemId = initialRoadmap.data.items[0]!.id;
    const directItemUpdate = await clientA
      .from("roadmap_items")
      .update({ status: "mastered" })
      .eq("id", aFirstItemId);
    expect(directItemUpdate.error).not.toBeNull();
    const directItemDelete = await clientA
      .from("roadmap_items")
      .delete()
      .eq("id", aFirstItemId);
    expect(directItemDelete.error).not.toBeNull();

    // 3. Student A submits diagnostic with 2 intentional misses (core-cs-os, aptitude-percentages-ratios).
    const answerKeyMap = new Map(
      CANONICAL_ANSWER_KEYS.map((k) => [k.practice_item_id, k.correct_option_id!])
    );
    const allDiagnosticItems = CANONICAL_PRACTICE_ITEMS.filter(
      (i) => i.is_diagnostic
    ).sort((a, b) => (a.diagnostic_order ?? 0) - (b.diagnostic_order ?? 0));

    const missedTopics = new Set<string>();
    const diagnosticAnswers = allDiagnosticItems.map((item) => {
      const correctId = answerKeyMap.get(item.id)!;
      const shouldMiss =
        item.topic_module_id === "core-cs-os" ||
        item.topic_module_id === "aptitude-percentages-ratios";
      if (shouldMiss) {
        missedTopics.add(item.topic_module_id);
        const wrongOpt = item.options!.find((o) => o.id !== correctId)!;
        return { practiceItemId: item.id, selectedOptionId: wrongOpt.id };
      }
      return { practiceItemId: item.id, selectedOptionId: correctId };
    });

    const diagRes = await submitDiagnosticAction({
      answers: diagnosticAnswers,
      idempotencyKey: `diag-roadmap-${runId}`,
    });
    expect(diagRes.ok).toBe(true);

    const upgradedRoadmap = await getMyActiveRoadmap();
    expect(upgradedRoadmap.ok).toBe(true);
    if (!upgradedRoadmap.ok || !upgradedRoadmap.data) return;

    expect(upgradedRoadmap.data.roadmap.id).toBe(initialRoadmap.data.roadmap.id);
    expect(upgradedRoadmap.data.roadmap.generation_mode).toBe("diagnostic");
    expect(upgradedRoadmap.data.items).toHaveLength(19);
    expect(upgradedRoadmap.data.items.map((i) => i.position)).toEqual(
      Array.from({ length: 19 }, (_, idx) => idx + 1)
    );
    // Missed topics are first (Bucket 0, ordered by faang tier: core-cs-os then aptitude-percentages-ratios).
    expect(upgradedRoadmap.data.items[0]?.topic_module_id).toBe("core-cs-os");
    expect(upgradedRoadmap.data.items[0]?.priority_source).toBe("diagnostic");
    expect(upgradedRoadmap.data.items[1]?.topic_module_id).toBe(
      "aptitude-percentages-ratios"
    );
    expect(upgradedRoadmap.data.items[1]?.priority_source).toBe("diagnostic");

    // 4. Mark a topic mastered in DB, then save a new service_campus goal -> preserves mastered status!
    const masteredTopicId = "dsa-basics-complexity";
    await db.query(
      `update public.roadmap_items
       set status = 'mastered'
       where roadmap_id = $1 and topic_module_id = $2`,
      [upgradedRoadmap.data.roadmap.id, masteredTopicId]
    );

    const newGoalRes = await saveTargetGoalAction({
      roleTrack: "swe_tech",
      targetTier: "service_campus",
      targetCompanies: "TCS, Infosys",
      targetDate: "2099-07-01",
      timezone: "Asia/Kolkata",
    });
    expect(newGoalRes.ok).toBe(true);
    if (!newGoalRes.ok) return;

    const newGoalRoadmap = await getMyActiveRoadmap();
    expect(newGoalRoadmap.ok).toBe(true);
    if (!newGoalRoadmap.ok || !newGoalRoadmap.data) return;

    expect(newGoalRoadmap.data.roadmap.target_goal_id).toBe(newGoalRes.data.id);
    expect(newGoalRoadmap.data.roadmap.id).not.toBe(
      upgradedRoadmap.data.roadmap.id
    );
    expect(newGoalRoadmap.data.roadmap.generation_mode).toBe("diagnostic");
    // Service campus tie-break places aptitude miss ahead of core_cs miss!
    expect(newGoalRoadmap.data.items[0]?.topic_module_id).toBe(
      "aptitude-percentages-ratios"
    );
    expect(newGoalRoadmap.data.items[1]?.topic_module_id).toBe("core-cs-os");
    const preservedMastered = newGoalRoadmap.data.items.find(
      (i) => i.topic_module_id === masteredTopicId
    );
    expect(preservedMastered?.status).toBe("mastered");

    // 5. Student B saves goal and skips diagnostic -> self_rating roadmap; deleting row self-heals on ensureMyRoadmap.
    activeServerClient = clientB;
    const goalBRes = await saveTargetGoalAction({
      roleTrack: "swe_tech",
      targetTier: "product_startups",
      targetCompanies: "Razorpay",
      targetDate: "2099-06-01",
      timezone: "Asia/Kolkata",
    });
    expect(goalBRes.ok).toBe(true);

    const skipRes = await skipDiagnosticAction({
      dsa: "confident",
      core_cs: "beginner",
      aptitude: "intermediate",
    });
    expect(skipRes.ok).toBe(true);

    const bRoadmap = await getMyActiveRoadmap();
    expect(bRoadmap.ok).toBe(true);
    if (!bRoadmap.ok || !bRoadmap.data) return;

    expect(bRoadmap.data.roadmap.generation_mode).toBe("self_rating");
    expect(bRoadmap.data.items).toHaveLength(19);
    // Core CS (beginner) occupies positions 1..4 ahead of Aptitude (intermediate) and DSA (confident).
    expect(
      bRoadmap.data.items.slice(0, 4).every((i) => i.topic.category === "core_cs")
    ).toBe(true);
    expect(
      bRoadmap.data.items.slice(4, 8).every((i) => i.topic.category === "aptitude")
    ).toBe(true);

    // Simulate missing roadmap and verify ensureMyRoadmap heals cleanly.
    await db.query(`delete from public.roadmaps where id = $1`, [
      bRoadmap.data.roadmap.id,
    ]);
    const healedRoadmap = await ensureMyRoadmap();
    expect(healedRoadmap.ok).toBe(true);
    if (healedRoadmap.ok && healedRoadmap.data) {
      expect(healedRoadmap.data.roadmap.generation_mode).toBe("self_rating");
      expect(healedRoadmap.data.items).toHaveLength(19);
    }

    // 6. Cross-student and invalid ID lookups by Student B on Student A's roadmap & item return FORBIDDEN + audit_events.
    const aRoadmapId = newGoalRoadmap.data.roadmap.id;
    const aItemId = newGoalRoadmap.data.items[0]!.id;

    expect(await getRoadmapById(aRoadmapId)).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(await getRoadmapItemById(aItemId)).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(await getRoadmapById("bad-roadmap-id")).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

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
      { resource_type: "roadmap", resource_id: aRoadmapId },
      { resource_type: "roadmap_item", resource_id: aItemId },
      { resource_type: "roadmap", resource_id: "bad-roadmap-id" },
    ]);

    // 7. Deleting a target_goal cascades to roadmaps and roadmap_items.
    await db.query(`delete from public.target_goals where id = $1`, [
      goalARes.data.id,
    ]);
    const cascaded = await db.query<{ count: string }>(
      `select count(*)::text as count from public.roadmaps where target_goal_id = $1`,
      [goalARes.data.id]
    );
    expect(Number(cascaded.rows[0]?.count)).toBe(0);
  });
});
