- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-5-authorization-audit-log-and-activation-telemetry.md`
  summary: Restore the AD-13 attempt-timezone decision and Story 1.2 unresolved initial-readiness topic-set note to epic-1-context.md before Story 1.2 planning.
  evidence: The Story 1.5 refresh of epic-1-context.md omitted those two Story 1.2 details from the earlier cached context while leaving ReadinessScore averaging over active roadmap modules (which do not exist until Story 2.1).
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-3-seed-canonical-topic-taxonomy-and-diagnostic-item-set.md`
  summary: Wrap multi-table canonical seed upserts (`topic_modules`, `practice_items`, `practice_item_answer_keys`) in a single atomic DB transaction / RPC if seed corpus scales.
  evidence: `supabase/seed/canonical-content.ts:1063-1087` executes three sequential PostgREST upserts; safe today because dataset is validated upfront and re-runs are idempotent.
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-3-seed-canonical-topic-taxonomy-and-diagnostic-item-set.md`
  summary: Consider unifying `listDiagnosticPracticeItems` with a single-snapshot PostgREST inner join (`topic_modules!inner(id)`) or React `cache()` around `requireStudent()`/`listTopicModules()` if diagnostic reads see dynamic concurrent module publishing.
  evidence: `src/modules/practice/queries.ts:63-78` performs `listTopicModules()` and `practice_items` in two sequential reads, leaving a sub-millisecond concurrent publish window.
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-3-seed-canonical-topic-taxonomy-and-diagnostic-item-set.md`
  summary: Evaluate adding DB-layer `email_confirmed_at is not null` gating to `topic_modules` and `practice_items` RLS `SELECT` policies if unconfirmed `authenticated` JWTs must be blocked at PostgREST level as well as server queries.
  evidence: `supabase/migrations/20261215000001_content_taxonomy.sql:52-56,115-129` allows any `authenticated` JWT while `requireStudent()` blocks unconfirmed emails at the app layer (and answer keys remain fully revoked).
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-2-student-sets-target-goal-and-completes-baseline-diagnostic.md`
  summary: Build focus-mode `/diagnostic` (9-MCQ baseline diagnostic & skip `SkillProfile`), `practice_attempts` scoring, initial `ReadinessScore` / `ReadinessSnapshot`, and diagnostic telemetry (`E01-REQ-04`, `05`, `06`, `09`).
  evidence: Split from Story 1.2 under the 1600-token spec cap; approved decisions for the follow-up spec are 1-A (all 19 published canonical topics denominator), 3-A (per-category `dsa`/`core_cs`/`aptitude` 3-level self-rating on skip), and 4-A (Next-step card on `/workspace` launches 2-step `/diagnostic` focus flow).
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-4-student-deletes-their-account.md`
  summary: Add an atomic `BEFORE DELETE ON public.students` trigger to hash any concurrent last-millisecond `audit_events` rows inside the `deleteUser` transaction.
  evidence: `src/modules/onboarding/account-deletion.ts:88-129` anonymizes `audit_events` immediately before `admin.auth.admin.deleteUser()`; deferred so complex Postgres trigger SQL can be verified directly against live Postgres.
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-4-student-deletes-their-account.md`
  summary: Forward the requested pathname from `src/lib/supabase/proxy.ts` to `(app)/layout.tsx` so non-proxy RSC fallbacks preserve `?next=/settings` instead of `/workspace`.
  evidence: `src/app/(app)/layout.tsx:10` calls `requireStudentOrRedirect("/workspace")`; today `src/lib/supabase/proxy.ts` intercepts unauth `/settings` requests with `/login?next=%2Fsettings`.
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-2-student-sets-target-goal-and-completes-baseline-diagnostic-2.md`
  summary: Parameterize `requireStudentOrRedirect` in `src/app/(focus)/layout.tsx` (matching `(app)/layout.tsx`) once additional `(focus)` routes beyond `/diagnostic` are added.
  evidence: `src/app/(focus)/layout.tsx:9` calls `requireStudentOrRedirect("/diagnostic")`; in Epic 1 `/diagnostic` is the only `(focus)` route and `src/app/(focus)/diagnostic/page.tsx:24` also invokes `requireStudentOrRedirect("/diagnostic")`.

## Deferred from: code review of spec-3-1-student-browses-curated-problems-by-topic-and-leetcode-style (2026-12-22)

- Add Playwright E2E tests (`tests/e2e/practice.spec.ts`) covering `/practice` topic/difficulty/status filtering and `/roadmap` `"Practice this topic"` links together with Story 3.2's interactive `/practice/[id]` solver flow.

## Deferred from: code review of spec-1-1-student-signs-up-and-logs-in (2026-12-22)

- Fix leading tab/newline `btrim` ordering bug in `public.extract_student_display_name` (`supabase/migrations/20261214000001_students.sql:52-64`): create a forward migration applying `btrim(regexp_replace(...))` before `split_part` when live Postgres migrations are next executed.
