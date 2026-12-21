import type { SupabaseClient } from "@supabase/supabase-js";
import { Pool } from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import {
  CANONICAL_ANSWER_KEYS,
  CANONICAL_PRACTICE_ITEMS,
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
  skipDiagnosticAction,
  startDiagnosticAction,
  submitDiagnosticAction,
} from "@/modules/onboarding/actions";
import {
  getCompletedDiagnosticResults,
  getPracticeAttemptById,
} from "@/modules/practice";
import {
  getReadinessScoreById,
  getReadinessSnapshotById,
  recomputeMyReadinessScore,
} from "@/modules/readiness";

describe("diagnostic attempts, skill profiles, readiness, idempotency, RLS, and authz audit", () => {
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

  test("RLS is enabled with SELECT-only access and service_role RPCs are denied to anon/authenticated", async () => {
    const db = getPool();
    const rlsRes = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `select tablename, rowsecurity
       from pg_tables
       where schemaname = 'public'
         and tablename in ('practice_attempts', 'skill_profile_entries', 'readiness_scores', 'readiness_snapshots')
       order by tablename`
    );

    expect(rlsRes.rows).toEqual([
      { tablename: "practice_attempts", rowsecurity: true },
      { tablename: "readiness_scores", rowsecurity: true },
      { tablename: "readiness_snapshots", rowsecurity: true },
      { tablename: "skill_profile_entries", rowsecurity: true },
    ]);

    const anonClient = createTestAnonClient();
    for (const table of [
      "practice_attempts",
      "skill_profile_entries",
      "readiness_scores",
      "readiness_snapshots",
    ] as const) {
      const sel = await anonClient.from(table).select("*");
      expect(sel.error).not.toBeNull();
    }

    const anonCommitReadiness = await anonClient.rpc("commit_readiness_update", {
      p_student_id: "11111111-1111-1111-1111-111111111111",
      p_score: null,
      p_state: "uncalibrated",
      p_scored_attempts_count: 0,
      p_topic_modules_count: 19,
      p_topic_breakdown: {},
      p_source: "recompute",
    });
    expect(anonCommitReadiness.error?.code).toBe("42501");

    const anonCommitDiag = await anonClient.rpc("commit_diagnostic_submission", {
      p_student_id: "11111111-1111-1111-1111-111111111111",
      p_idempotency_key: "k1",
      p_attempts: [],
      p_score: null,
      p_state: "uncalibrated",
      p_scored_attempts_count: 0,
      p_topic_modules_count: 19,
      p_topic_breakdown: {},
    });
    expect(anonCommitDiag.error?.code).toBe("42501");
  });

  test("diagnostic scoring, active TargetGoal enforcement, 19-topic AD-9 readiness, idempotency, skip isolation, telemetry uniqueness, and cross-student denial", async () => {
    const admin = createTestAdminClient();
    const db = getPool();
    const runId = Date.now().toString(36);
    const password = `TestPass!${runId}`;

    const emailA = buildTaggedTestEmail(`diag-a-${runId}`);
    const emailB = buildTaggedTestEmail(`diag-b-${runId}`);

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

    // Authenticated client cannot call service_role-only RPCs or direct writes (AD-8).
    const directAttemptInsert = await clientA.from("practice_attempts").insert({
      student_id: userA.id,
      practice_item_id: "diag-dsa-arrays-prefix-sum",
      topic_module_id: "dsa-arrays-hashing",
      source: "diagnostic",
      format: "mcq",
      difficulty: "easy",
      timezone: "Asia/Kolkata",
      idempotency_key: "forged-key",
    });
    expect(directAttemptInsert.error).not.toBeNull();

    const authCommitReadiness = await clientA.rpc("commit_readiness_update", {
      p_student_id: userA.id,
      p_score: 100,
      p_state: "current",
      p_scored_attempts_count: 9,
      p_topic_modules_count: 19,
      p_topic_breakdown: {},
      p_source: "diagnostic",
    });
    expect(authCommitReadiness.error?.code).toBe("42501");

    // Build all 9 correct answers.
    const answerKeyMap = new Map(
      CANONICAL_ANSWER_KEYS.map((k) => [k.practice_item_id, k.correct_option_id!])
    );
    const allDiagnosticItems = CANONICAL_PRACTICE_ITEMS.filter(
      (i) => i.is_diagnostic
    ).sort((a, b) => (a.diagnostic_order ?? 0) - (b.diagnostic_order ?? 0));
    const allCorrectAnswers = allDiagnosticItems.map((item) => ({
      practiceItemId: item.id,
      selectedOptionId: answerKeyMap.get(item.id)!,
    }));

    // Without an active TargetGoal, diagnostic actions and SQL RPCs fail with 22023 / VALIDATION_ERROR.
    activeServerClient = clientA;
    const noGoalStart = await startDiagnosticAction();
    expect(noGoalStart.ok).toBe(false);
    const noGoalSubmit = await submitDiagnosticAction({
      answers: allCorrectAnswers,
      idempotencyKey: `no-goal-${runId}`,
    });
    expect(noGoalSubmit.ok).toBe(false);
    const noGoalSkip = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(noGoalSkip.ok).toBe(false);

    const noGoalRpc = await clientA.rpc("skip_diagnostic_onboarding", {
      p_dsa_level: "beginner",
      p_core_cs_level: "intermediate",
      p_aptitude_level: "confident",
    });
    expect(noGoalRpc.error?.code).toBe("22023");

    // Save goal for Student A in America/New_York to test timezone stamping onto PracticeAttempt.
    await clientA.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "faang_big_tech",
      p_target_companies: "Google",
      p_target_date: "2099-05-01",
      p_timezone: "America/New_York",
    });

    // diagnostic_started is emitted at most once per student.
    await startDiagnosticAction();
    await startDiagnosticAction();
    const startedEvents = await db.query<{ id: string }>(
      `select id from public.events where student_id = $1 and name = 'diagnostic_started'`,
      [userA.id]
    );
    expect(startedEvents.rows).toHaveLength(1);

    const idempotencyKey = `diag-e2e-${runId}`;
    const submitRes = await submitDiagnosticAction({
      answers: allCorrectAnswers,
      idempotencyKey,
    });
    expect(submitRes.ok).toBe(true);
    if (!submitRes.ok) return;

    expect(submitRes.data.alreadyCommitted).toBe(false);
    expect(submitRes.data.totalCount).toBe(9);
    expect(submitRes.data.correctCount).toBe(9);
    expect(submitRes.data.readiness.score).toBe(47.37);
    expect(submitRes.data.readiness.state).toBe("current");
    expect(
      submitRes.data.attempts.every((a) => a.timezone === "America/New_York")
    ).toBe(true);

    // Populated getCompletedDiagnosticResults() returns sorted feedback with options + explanations.
    const completedSummary = await getCompletedDiagnosticResults();
    expect(completedSummary.ok).toBe(true);
    if (completedSummary.ok && completedSummary.data) {
      expect(completedSummary.data.totalCount).toBe(9);
      expect(completedSummary.data.correctCount).toBe(9);
      expect(completedSummary.data.feedback.map((f) => f.diagnosticOrder)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9,
      ]);
      expect(completedSummary.data.feedback[0]?.explanation).toBeTruthy();
      expect(completedSummary.data.feedback[0]?.correctOptionText).toBeTruthy();
    }

    const studentARow = await db.query<{ status: string }>(
      `select status from public.students where id = $1`,
      [userA.id]
    );
    expect(studentARow.rows[0]?.status).toBe("active");

    // Idempotent retry returns same results without inserting duplicate attempts or snapshots.
    const retryRes = await submitDiagnosticAction({
      answers: allCorrectAnswers,
      idempotencyKey,
    });
    expect(retryRes.ok).toBe(true);
    if (retryRes.ok) {
      expect(retryRes.data.alreadyCommitted).toBe(true);
      expect(retryRes.data.readiness.score).toBe(47.37);
    }

    const attemptsCount = await db.query<{ count: string }>(
      `select count(*)::text as count from public.practice_attempts where student_id = $1`,
      [userA.id]
    );
    expect(Number(attemptsCount.rows[0]?.count)).toBe(9);

    const snapshotsCount = await db.query<{ count: string }>(
      `select count(*)::text as count from public.readiness_snapshots where student_id = $1`,
      [userA.id]
    );
    expect(Number(snapshotsCount.rows[0]?.count)).toBe(1);

    const completedEvents = await db.query<{ id: string }>(
      `select id from public.events where student_id = $1 and name = 'diagnostic_completed'`,
      [userA.id]
    );
    expect(completedEvents.rows).toHaveLength(1);

    // Retake and post-completion skip are both rejected with DIAGNOSTIC_ALREADY_COMPLETED.
    const retakeRes = await submitDiagnosticAction({
      answers: allCorrectAnswers,
      idempotencyKey: `diag-retake-${runId}`,
    });
    expect(retakeRes.ok).toBe(false);
    if (!retakeRes.ok) {
      expect(retakeRes.error.code).toBe("DIAGNOSTIC_ALREADY_COMPLETED");
    }

    const postCompletionSkip = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(postCompletionSkip.ok).toBe(false);
    if (!postCompletionSkip.ok) {
      expect(postCompletionSkip.error.code).toBe("DIAGNOSTIC_ALREADY_COMPLETED");
    }

    // Student B sets active goal and skips diagnostic with self-ratings.
    activeServerClient = clientB;
    await clientB.rpc("save_target_goal", {
      p_role_track: "swe_tech",
      p_target_tier: "product_startups",
      p_target_companies: "Razorpay",
      p_target_date: "2099-05-01",
      p_timezone: "Asia/Kolkata",
    });

    const skipRes = await skipDiagnosticAction({
      dsa: "beginner",
      core_cs: "intermediate",
      aptitude: "confident",
    });
    expect(skipRes.ok).toBe(true);
    if (!skipRes.ok) return;

    expect(skipRes.data.readiness.state).toBe("uncalibrated");
    expect(skipRes.data.readiness.score).toBeNull();
    expect(skipRes.data.skillProfile).toHaveLength(3);

    const studentBRow = await db.query<{ status: string }>(
      `select status from public.students where id = $1`,
      [userB.id]
    );
    expect(studentBRow.rows[0]?.status).toBe("active");

    // Recomputing readiness for skipped Student B still keeps it uncalibrated (self-ratings isolated).
    const recomputeB = await recomputeMyReadinessScore({ source: "recompute" });
    expect(recomputeB.ok).toBe(true);
    if (recomputeB.ok) {
      expect(recomputeB.data.readinessScore.state).toBe("uncalibrated");
      expect(recomputeB.data.readinessScore.score).toBeNull();
    }

    const skippedEvents = await db.query<{ id: string }>(
      `select id from public.events where student_id = $1 and name = 'diagnostic_skipped'`,
      [userB.id]
    );
    expect(skippedEvents.rows).toHaveLength(1);

    // Cross-student read-by-id on Student A's attempt, readiness score, and snapshot by Student B
    // returns FORBIDDEN and inserts authz_denied rows.
    const aAttemptId = submitRes.data.attempts[0]!.id;
    const aScoreId = submitRes.data.readiness.id;
    const aSnapRes = await db.query<{ id: string }>(
      `select id from public.readiness_snapshots where student_id = $1 limit 1`,
      [userA.id]
    );
    const aSnapId = aSnapRes.rows[0]!.id;

    expect(await getPracticeAttemptById(aAttemptId)).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(await getReadinessScoreById(aScoreId)).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });
    expect(await getReadinessSnapshotById(aSnapId)).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "We couldn't find that page." },
    });

    const auditRows = await db.query<{ resource_type: string; resource_id: string }>(
      `select resource_type, resource_id
       from public.audit_events
       where actor_student_id = $1
       order by occurred_at asc`,
      [userB.id]
    );
    expect(auditRows.rows).toEqual([
      { resource_type: "practice_attempt", resource_id: aAttemptId },
      { resource_type: "readiness_score", resource_id: aScoreId },
      { resource_type: "readiness_snapshot", resource_id: aSnapId },
    ]);

    // Skipped Student B can complete diagnostic once later, calibrating readiness.
    const bCompleteRes = await submitDiagnosticAction({
      answers: allCorrectAnswers,
      idempotencyKey: `diag-b-${runId}`,
    });
    expect(bCompleteRes.ok).toBe(true);
    if (bCompleteRes.ok) {
      expect(bCompleteRes.data.readiness.state).toBe("current");
      expect(bCompleteRes.data.readiness.score).toBe(47.37);
    }
  });
});
