---
title: 'Story 1.2 (Part 1): Student sets target goal and timezone'
type: 'feature'
created: '2026-12-16'
status: 'done'
baseline_commit: 'ddd128fb691a40ece35c70fb2aef7daf9fbb2448'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Confirmed students land on a placeholder `/workspace` card with no way to set their `TargetGoal` or capture their browser timezone (`E01-REQ-03`, `AD-13`).

**Approach:** Add `students.timezone`, `target_goals` schema and server queries/actions in `src/modules/onboarding/`, and replace the `/workspace` placeholder with a Next-step `TargetGoal` form and active-goal summary card committed in Postgres before confirmation (`INV-1`).

## Boundaries & Constraints

**Always:**
- Enforce `requireStudent()`, email confirmation, and RLS `auth.uid() = student_id` with `SELECT`-only grants on `target_goals` and writes via `SECURITY DEFINER` RPCs (`AD-2`, `AD-8`).
- Enforce SWE/tech-only `role_track = 'swe_tech'`, preset `target_tier` (`faang_big_tech`, `product_startups`, `service_campus`), optional `target_companies` (`<= 200` chars), future `target_date` (`> today` in student timezone), and at most one `active` goal per student (partial unique index; elapsed goals transition `active -> expired` on read).
- Capture browser IANA `timezone` once on first save (validating via `Intl.supportedValuesOf` / `DateTimeFormat`, fallback `'Asia/Kolkata'`), keeping it immutable during onboarding (`AD-13`).
- Verify resource ownership via `assertStudentOwnership()` before any read-by-id on `target_goals` (`AD-7`), returning `FORBIDDEN` (`"We couldn't find that page."`) on mismatch.
- Keep `students.status = 'onboarding'` until the deferred diagnostic/skip flow ships; compose UI strictly with `shadcn/ui` (install `select` via shadcn MCP) and `DESIGN.md`/`EXPERIENCE.md` tokens (`AD-12`); ask owner confirmation before hosted migrations.

**Never:**
- Build `/diagnostic`, `practice_attempts`, `skill_profile_entries`, `ReadinessScore`/`ReadinessSnapshot`, or `diagnostic_*` telemetry (split to `deferred-work.md`).
- Expose `admin.ts` outside `audit*.ts`/`scoring*.ts`, show optimistic save success (`INV-1`), or push/deploy remotely.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Save new `TargetGoal` | Valid tier, optional companies, date `> today`, IANA tz | Commits `active` goal (`target_goals`) + sets `students.timezone` once; toast `"Saved."`; shows active goal card | Invalid fields keep values, focus first invalid input, show `FieldError` |
| Replace / expire goal | New goal submitted while prior is `active`, or elapsed `target_date` read | Supersedes prior `active` -> `expired` (or marks elapsed `active` -> `expired` on read) before returning | DB error keeps form inputs + shows inline `Alert variant="destructive"` |
| Past/bad date or tz | `target_date <= today` or invalid tz string | Date fails `VALIDATION_ERROR`; bad tz falls back to `'Asia/Kolkata'` | No row mutated on invalid goal input |
| Cross-student read | Student A calls `getTargetGoalById(B.id)` | Returns `FORBIDDEN` (`"We couldn't find that page."`) and writes `authz_denied` audit row | Audit error still returns `FORBIDDEN` |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20261214000001_students.sql`, `20261214000002_audit_and_events.sql` -- `students` (needs `timezone` + `timezone_captured_at`), `ensure_student()`, `SELECT`-only RLS pattern.
- `src/modules/onboarding/{types,require-student,audit,validation,actions,index}.ts` -- extend `StudentRecord`/`requireStudent()` for `timezone`; reuse `ActionResult<T>`, `assertStudentOwnership()` (`resourceType = "target_goal"`), `AUTH_MESSAGES`.
- `src/app/(app)/workspace/page.tsx`, `src/components/ui/*` -- install `select` via shadcn MCP; replace placeholder `Card` on `/workspace` while keeping `onboarding_started` telemetry intact.
- `tests/integration/students-rls.test.ts`, `tests/helpers/{env,supabase-admin}.ts` -- reuse `createTaggedTestUser()` / RLS test patterns.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ui/select.tsx` -- install `select` via shadcn MCP per `DESIGN.md` -- tier dropdown primitive.
- [x] `supabase/migrations/20261216000001_target_goals_and_timezone.sql` -- add `students.timezone` / `timezone_captured_at`, `target_goals` table (unique `active` partial index, `updated_at` trigger, `SELECT`-only RLS), and `SECURITY DEFINER` RPCs for saving goal/timezone and expiring elapsed goals on read -- DB schema.
- [x] `src/modules/onboarding/{types,require-student,goal,actions,index}.ts` -- add `timezone` to `StudentRecord`, `TargetGoal` validation/read/save helpers, `getTargetGoalById()` (`assertStudentOwnership`), and `saveTargetGoalAction()` -- domain logic.
- [x] `src/components/onboarding/target-goal-card.tsx`, `src/app/(app)/workspace/page.tsx` -- build Next-step `TargetGoal` form (auto-capturing browser timezone) and active-goal summary view (`EXPERIENCE.md` rules) -- UI surface.
- [x] `tests/unit/{goal,workspace-page}.test.ts*`, `tests/integration/target-goals.test.ts`, `tests/e2e/target-goal.spec.ts` -- test validation, expiry-on-read, timezone immutability, RLS/cross-student denial, and mobile/desktop form flows -- verification.

**Acceptance Criteria:**
- Given a confirmed student with no active goal, when they submit a tier, optional companies, and future date on `/workspace`, then Postgres commits the `active` `target_goals` row and once-only `students.timezone` before UI confirmation.
- Given an active `target_goals` row whose `target_date <= current_date` in the student's timezone, when `/workspace` or `getActiveTargetGoal()` reads it, then it transitions to `expired` and prompts for a new goal.

## Implementation Notes

### Implementation Summary, 2026-12-16

- Implemented `supabase/migrations/20261216000001_target_goals_and_timezone.sql` (`students.timezone` / `timezone_captured_at`, `target_goals`, `SELECT`-only RLS, and `SECURITY DEFINER` RPCs), installed `src/components/ui/select.tsx`, added `TargetGoal` and timezone domain logic in `src/modules/onboarding/`, replaced `/workspace` with `<TargetGoalCard>`, and added unit/integration/E2E suites.
- Deferred `/diagnostic`, `practice_attempts`, `skill_profile_entries`, initial `ReadinessScore`/`ReadinessSnapshot`, and diagnostic telemetry to `deferred-work.md` per split decision (`1-A`, `3-A`, `4-A`).
- Verified locally after review patches: `npm run lint`, `npm run typecheck`, `npm run test:unit` (18 files, 114 tests), and `npx next build --webpack` passed; `npm run test:integration` and `npm run test:e2e` await `.env.local` and hosted migration confirmation.

## Spec Change Log

## Review Triage Log

| ID | Source | Location | Summary | Verdict | Disposition |
|---|---|---|---|---|---|
| ECH-1 | edge-case-hunter | `src/modules/onboarding/validation.ts:147-156` | Non-string `roleTrack` throws `TypeError` on `.trim()` instead of returning validation message | medium | patch |
| ECH-2 | edge-case-hunter | `src/modules/onboarding/goal.ts:137-151` | Null/non-object `input` throws `TypeError` reading `input.timezone`, surfacing `SERVICE_UNAVAILABLE` | medium | patch |
| ECH-3 / BH-2 | edge-case-hunter, blind-hunter | `src/components/onboarding/target-goal-card.tsx:292-301` | Server `fieldErrors` with only unrendered keys (`roleTrack`) or `{}` returns early with zero UI error | medium | patch |
| ECH-4 | edge-case-hunter | `src/components/onboarding/target-goal-card.tsx:253-256` | Form submit while `isPending` fires duplicate `saveTargetGoalAction` calls | medium | patch |
| ECH-5 / BH-10b | edge-case-hunter, blind-hunter | `src/components/onboarding/target-goal-card.tsx:114-122` | Prop sync when `initialGoal` changes does not reset `isEditing`, `fieldErrors`, `serverError`, or `hasSubmitted` | medium | patch |
| BH-1 / VG-O1 | blind-hunter, verification-gap | `src/components/onboarding/target-goal-card.tsx:188-197` | Offline toast `"You're offline. We'll retry when you're back."` once + inline alert matches `EXPERIENCE.md#state-patterns` L99 and `auth-card.tsx` L217 | false | drop |
| BH-3 | blind-hunter | `supabase/migrations/20261216000001_target_goals_and_timezone.sql` | Postgres `btrim()` strips spaces only (not `\t`/`\r`/`\n` like JS `.trim()`) in `resolve_valid_timezone` / `save_target_goal` | low | patch |
| BH-4 | blind-hunter | `src/modules/onboarding/goal.ts:175-190` | `saveTargetGoal` only maps target-date `22023` errors and turns other `22023` RPC validation errors into `SERVICE_UNAVAILABLE` | low | patch |
| BH-5 | blind-hunter | `supabase/migrations/20261216000001_target_goals_and_timezone.sql` | `target_goals_select_own` omits `email_confirmed_at`; refuted/negligible since RPCs/writes already block unconfirmed users so they own zero rows | low | drop |
| BH-6a | blind-hunter | `src/modules/onboarding/goal.ts:77-88` | Non-UUID `goalId` returning `FORBIDDEN` + `authz_denied` intentionally matches `student-queries.ts` and `EXPERIENCE.md` L100 | false | drop |
| BH-6b | blind-hunter | `tests/integration/target-goals.test.ts` | Integration test omits calling `getTargetGoalById()` directly and asserting `authz_denied` row in `public.audit_events` | medium | patch |
| BH-7 | blind-hunter | `tests/unit/{goal,actions}.test.ts` | Missing unit tests for `saveTargetGoalAction` catch path and error branches covered alongside VG-2/VG-3 | medium | patch |
| BH-8 | blind-hunter | `tests/unit/target-goal-card.test.tsx` | Missing unit tests for >200-char `targetCompanies`, edit + `Cancel` restoration, rejected action promise, and VG-2/VG-4 paths | medium | patch |
| BH-9 | blind-hunter | `tests/integration/target-goals.test.ts` | Missing direct `UPDATE`/`DELETE` denial checks, `updated_at` trigger check, and `save_target_goal` `22023` boundary cases | low | patch |
| BH-10a | blind-hunter | `src/components/onboarding/target-goal-card.tsx` | Omitting HTML `maxLength` allows typing >200 chars so inline `FieldError` feedback fires instead of silent truncation | false | drop |
| BH-11 | blind-hunter | `src/modules/onboarding/actions.ts:311-316` | Empty `catch {}` around `revalidatePath` masks unexpected runtime errors (`actions.test.ts` already mocks `next/cache`) | low | patch |
| BH-12 | blind-hunter | `spec-1-2-*.md`, `sprint-status.yaml` | Empty triage log and `in-progress` status reflect active Step 4 prior to triage and Step 5 completion | false | drop |
| VG-1 | verification-gap | `tests/unit/target-goal-card.test.tsx` | Pre-verified: locked `studentTimezone` (`timezoneCaptured={true}`) across date boundary ahead of browser tz untested | medium | patch |
| VG-2 | verification-gap | `tests/unit/{goal,target-goal-card}.test.ts*` | Pre-verified: `saveTargetGoal` RPC `22023`/generic error mapping and `TargetGoalCard` server `fieldErrors` focus untested | medium | patch |
| VG-3 | verification-gap | `tests/unit/goal.test.ts` | Pre-verified: `getTargetGoalById` non-UUID guard and `expire_elapsed_target_goals`/`select` DB errors untested | medium | patch |
| VG-4 | verification-gap | `tests/unit/target-goal-card.test.tsx` | Pre-verified: `loadError` `"Try again"` click and `navigator.onLine === false` submit guard untested | medium | patch |
| VG-O2 | verification-gap | `tests/unit/require-student.test.ts` | Existing-row `students` select path (`timezone`, `timezone_captured_at`) lacks dedicated unit test | low | patch |

## Verification

**Prerequisite:** `.env.local` populated and migrations `20261214000001`–`20261216000001` applied after owner confirmation; else report `test:integration` and `test:e2e` as not run.

**Commands:**
- `npm run lint && npm run typecheck && npx next build --webpack` -- expected: 0 errors
- `npm run test:unit` -- expected: all unit tests pass
- `npm run test:integration` -- expected: `target_goals` RLS, expiry, timezone immutability, and `authz_denied` tests pass
- `npm run test:e2e` -- expected: `/workspace` target-goal creation, validation, and edit flows pass
