---
title: 'Story 1.2 (Part 2): Baseline diagnostic, skip self-rating, and initial ReadinessScore'
type: 'feature'
created: '2026-12-20'
status: 'done'
baseline_commit: '42d817f5c5e0ada74144ee9f72533842f17373f3'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Confirmed students can save a `TargetGoal`, but have no `/diagnostic` baseline flow, skip `SkillProfile` fallback, initial `ReadinessScore`, or diagnostic telemetry (`E01-REQ-04`–`06`, `09`).

**Approach:** Add `practice_attempts`, `skill_profile_entries`, `readiness_scores`, and `readiness_snapshots` schema (`SELECT`-only RLS), implement server-side answer-key grading (`practice/scoring.ts`) and `AD-9` 19-topic `ReadinessScore` computation (`readiness/scoring.ts`), build the Focus-layout `/diagnostic` step-by-step MCQ + `3-A` category-skip + summary flow, and surface diagnostic/readiness status on `/workspace` after a `TargetGoal` is saved (`1-A`, `4-A`).

## Boundaries & Constraints

**Always:**
- Enforce `requireStudent()`, `SELECT`-only RLS (`auth.uid() = student_id`) on `practice_attempts`, `skill_profile_entries`, `readiness_scores`, and `readiness_snapshots`, and ownership checks (`assertStudentOwnership`) before any read-by-id (`AD-2`, `AD-7`, `AD-8`).
- Grade diagnostic answers strictly server-side against `practice_item_answer_keys` in `src/modules/**/scoring*.ts` (`eslint.config.mjs`-permitted `createAdminClient()`), never exposing `correct_option_id`, `reference_solution`, or `explanation` before Postgres commit (`AD-8`).
- Require client `idempotency_key` (`UNIQUE (student_id, idempotency_key)`) on diagnostic attempt batch submits so retries return existing persisted results with zero duplicate attempts or snapshots (`AD-8`, `INV-1`).
- Stamp `students.timezone` onto every `PracticeAttempt` (`AD-13`) and transition `students.status` `'onboarding' -> 'active'` only after Postgres commits either diagnostic attempts + `ReadinessScore` or skip `SkillProfile` + `uncalibrated` `ReadinessScore`.
- Compute `ReadinessScore` (`AD-9`, `1-A` approved): last 30 days scored attempts (`easy: 1`, `medium: 2`, `hard: 3`), averaged across all 19 published canonical `TopicModule`s (unattempted = `0`), scaled `0–100`; keep `uncalibrated` (`score = null`) when `< 5` scored attempts (`AD-3`, `AD-9`); self-ratings (`skill_profile_entries` for `dsa`/`core_cs`/`aptitude`: `beginner`/`intermediate`/`confident`, `3-A` approved) never feed readiness math.
- Emit `diagnostic_started`, `diagnostic_completed`, and `diagnostic_skipped` at most once per student via `logTelemetryEvent()` / `events` unique index without PII (`AD-11`).
- Enforce approved UX & retake flow: `/workspace` prioritizes `TargetGoal` setup first (redirect `/diagnostic` -> `/workspace` when no active goal exists), then highlights the single `"Start baseline diagnostic"` Next-step card; `/diagnostic` runs one question at a time (`Progress` `1 of 9`, Back/Next, all 9 required on Submit) with an informational `9:00` countdown (`tabular-nums`, `text-warning` under `1:00`, warning without auto-submit at `0:00`) and reveals an in-page results summary (score + per-item feedback/`explanation` + `"Back to Today"`) only after commit (`INV-1`); skipped students may complete `/diagnostic` once later from `/workspace`, while completed students see their completion state/summary without retaking.
- Install `radio-group` and `progress` via shadcn CLI/MCP per `DESIGN.md`, use existing `alert-dialog` (`Cancel` focused) for Focus-mode `"Exit"`, keep strictly at most one `bg-highlight-soft` Next-step card on `/workspace`, and require owner confirmation before hosted migrations.

**Never:**
- Build Roadmaps (`E02`), open practice library/code runner (`E03`), timed mocks (`E04`), `/progress` charts (`E05`), or expose `admin.ts` outside `scoring*.ts` / `audit*.ts` / `account-deletion*.ts`.
- Show completion before Postgres commits (`INV-1`), overwrite `TargetGoal` behavior from Part 1 except adding diagnostic/readiness status, or push/deploy remotely.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Complete diagnostic | All 9 answers submitted with `idempotency_key` | Grades server-side, stores 9 `practice_attempts` (`source='diagnostic'`, `timezone`), computes 19-topic `ReadinessScore` + `ReadinessSnapshot`, sets `status='active'`, emits `diagnostic_completed` once, renders score + explanations | Incomplete answers or invalid item/option fails `VALIDATION_ERROR`; DB failure keeps selections + `"Couldn't save. Check your connection and try again."` |
| Idempotent retry | Resubmit same `idempotency_key` | Returns persisted graded results and readiness without inserting duplicate attempts/snapshots | Invalid item/option returns `VALIDATION_ERROR` |
| Skip diagnostic | Category ratings (`dsa`, `core_cs`, `aptitude`) submitted | Saves `skill_profile_entries`, keeps `readiness_scores` `uncalibrated`, sets `status='active'`, emits `diagnostic_skipped` | Invalid level fails `VALIDATION_ERROR`; no readiness score computed |
| Exit confirmation | Click `"Exit"` with unsaved selections/progress | Opens `AlertDialog` (`Cancel` focused); confirming discards draft and returns to `/workspace` | `Cancel` / `Esc` preserves selections |
| Cross-student read | Student A requests Student B readiness/attempt by ID | Returns `FORBIDDEN` (`"We couldn't find that page."`) and writes `authz_denied` audit row | Audit failure still returns `FORBIDDEN` |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20261214000001_students.sql`, `20261214000002_audit_and_events.sql`, `20261215000001_content_taxonomy.sql`, `20261216000001_target_goals_and_timezone.sql` -- `students` (`status`, `timezone`), `events` / `log_event()`, `topic_modules` (19 published), `practice_items` (9 diagnostic MCQs), `practice_item_answer_keys`.
- `src/modules/onboarding/{types,require-student,audit,telemetry,goal,index}.ts` -- `requireStudentOrRedirect()`, `getActiveTargetGoal()`, `logTelemetryEvent()`, `assertStudentOwnership()`, `AuditResourceType`.
- `src/modules/practice/{types,queries,index}.ts`, `src/modules/roadmap/{types,queries,index}.ts` -- `listDiagnosticPracticeItems()`, `listTopicModules()`, `TOPIC_MODULE_CATEGORIES`.
- `eslint.config.mjs` -- already allows `@/lib/supabase/admin` in `src/modules/**/scoring*.ts`.
- `src/lib/supabase/proxy.ts` -- `/diagnostic` already in `PROTECTED_PREFIXES`.
- `src/app/(app)/{layout,workspace/page}.tsx`, `src/components/onboarding/target-goal-card.tsx`, `src/components/ui/*` -- `(app)` layout always mounts sidebar so `/diagnostic` needs `(focus)`; `radio-group` and `progress` missing from `src/components/ui/`.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ui/{radio-group,progress}.tsx` -- install `radio-group` and `progress` via shadcn CLI/MCP per `DESIGN.md` -- diagnostic option & progress primitives.
- [x] `supabase/migrations/20261216000003_diagnostic_attempts_skill_profiles_readiness.sql` -- create `practice_attempts` (`UNIQUE (student_id, idempotency_key)`), `skill_profile_entries`, `readiness_scores`, `readiness_snapshots`, `SELECT`-only RLS, and extend `events` once-per-student index/RPC for `diagnostic_started`/`completed`/`skipped` -- DB schema.
- [x] `src/modules/practice/{types,attempts,scoring,index}.ts` -- server-side MCQ answer-key grading (`scoring.ts` via `createAdminClient()`), idempotent `practice_attempts` writes stamping student `timezone`, and ownership-checked attempt read queries -- attempt & scoring service.
- [x] `src/modules/readiness/{types,scoring,queries,index}.ts` -- `AD-9` 19-topic difficulty-weighted `ReadinessScore` + `ReadinessSnapshot` computation (`uncalibrated` < 5 attempts) and ownership-checked readiness read service -- readiness engine.
- [x] `src/modules/onboarding/{skill-profile,actions,index}.ts` -- `SkillProfile` (`dsa`/`core_cs`/`aptitude` category self-ratings), `startDiagnosticAction()`, `submitDiagnosticAction()`, `skipDiagnosticAction()`, status `'onboarding' -> 'active'`, and `diagnostic_*` telemetry -- onboarding actions.
- [x] `src/app/(focus)/{layout,diagnostic/page}.tsx`, `src/components/diagnostic/*`, `src/app/(app)/workspace/page.tsx`, `src/components/workspace/readiness-card.tsx` -- Focus-mode `/diagnostic` (items, timer, `Exit` `AlertDialog`, skip self-rating, completion view) and `/workspace` Next-step CTA + initial readiness (`X%` or `Uncalibrated`) -- UI surfaces.
- [x] `tests/unit/*.test.ts*`, `tests/integration/diagnostic-readiness.test.ts`, `tests/e2e/diagnostic.spec.ts` -- test grading, `AD-9` 19-topic math & `< 5` uncalibrated state, idempotency, self-rating isolation from readiness, RLS/audit denial, Focus UX, and `/workspace` states -- verification.

**Acceptance Criteria:**
- Given a confirmed student completes the diagnostic, when submitted, then 9 graded `practice_attempts` (`source='diagnostic'`, student `timezone`), a 19-topic `readiness_scores` row + `readiness_snapshots` row, `students.status='active'`, and `diagnostic_completed` commit in Postgres before results render, and retries with the same `idempotency_key` return existing rows without duplicates.
- Given a confirmed student skips the diagnostic with category self-ratings (`beginner`/`intermediate`/`confident`), when submitted, then `skill_profile_entries`, `uncalibrated` `readiness_scores`, `students.status='active'`, and `diagnostic_skipped` commit cleanly, and cross-student reads on attempts/readiness log `authz_denied` and return `FORBIDDEN`.

## Implementation Notes
- Implemented Story 1.2 (Part 2) per spec with transactional Postgres RPCs (`commit_diagnostic_submission`, `commit_readiness_update`, `skip_diagnostic_onboarding`, `complete_diagnostic_onboarding`), server-side answer-key grading, idempotent attempt & snapshot writes with student timezone stamping, `AD-9` 19-topic difficulty-weighted `ReadinessScore` (`uncalibrated` < 5 attempts), Focus-mode `/diagnostic` with `9:00` informational timer & skip self-ratings (`dsa`, `core_cs`, `aptitude`), and `/workspace` Next-step CTA + `ReadinessCard`.
- Verified after Step 4 patches: `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit -- --maxWorkers=2` (`26` files, `163` tests passed), and `npx next build --webpack` (0 errors; `--webpack` used due to proxy CA restriction on Turbopack Google Fonts fetch).
- Not run locally: `npm run test:integration` and `npm run test:e2e` require hosted Supabase credentials in `.env.local`, applied migrations (`20261214000001`–`20261216000003`), and `npm run seed`.

## Spec Change Log

## Review Triage Log
| Layer | Finding | Severity | Disposition | Target |
| --- | --- | --- | --- | --- |
| blind / edge / vgap | Non-atomic diagnostic commit (`attempts` -> `readiness` -> `status`) and split `readiness_scores`/`snapshots` writes can strand partial state on error | high | patch | `supabase/migrations/20261216000003_diagnostic_attempts_skill_profiles_readiness.sql`, `src/modules/practice/scoring.ts`, `src/modules/readiness/scoring.ts`, `src/modules/onboarding/actions.ts` |
| blind-hunter | Diagnostic actions & RPCs omit active `TargetGoal` enforcement | high | patch | `src/modules/onboarding/actions.ts`, `src/modules/onboarding/skill-profile.ts`, `src/modules/practice/scoring.ts`, `supabase/migrations/20261216000003_diagnostic_attempts_skill_profiles_readiness.sql` |
| blind / edge | Playwright strict-mode collision on `getByText("47%")` and missing E2E flows (`View diagnostic summary`, Back/Next, Exit dialog, incomplete submit) | high | patch | `tests/e2e/diagnostic.spec.ts` |
| edge-case-hunter | `MAX_IDEMPOTENCY_KEY_LENGTH = 200` allows `${key}:${item.id}` to exceed DB `char_length <= 200` | medium | patch | `src/modules/practice/scoring.ts` |
| blind / edge | `listMyPracticeAttempts` lacks pagination past 1000 rows; `calculateReadinessScore` counts/timestamps before topic filter; `recomputeMyReadinessScore` silently falls through on `scoreLookupError` | medium | patch | `src/modules/practice/attempts.ts`, `src/modules/readiness/scoring.ts` |
| edge-case-hunter | `Progress` omits `value={value}` on `ProgressPrimitive.Root`, dropping `aria-valuenow` | medium | patch | `src/components/ui/progress.tsx` |
| blind / edge | `DiagnosticFlow` timer drift (`[mode, secondsRemaining]`), every-second `aria-live="polite"`, skip loses MCQ exit warning, empty-items falls through to skip, false offline retry copy, stale `DIAGNOSTIC_ALREADY_COMPLETED` UI | medium | patch | `src/components/diagnostic/diagnostic-flow.tsx` |
| blind / edge | Partial-load errors (`readinessResult` on completed `/diagnostic`, `skillProfileResult` on `/workspace`, unlogged `listTopicModules`), missing retry/`<h1>` on error views, `/diagnostic` link prefetching | medium | patch | `src/app/(focus)/diagnostic/page.tsx`, `src/app/(app)/workspace/page.tsx`, `src/components/workspace/readiness-card.tsx` |
| verification-gap | `DiagnosticFlow` idempotency-key reuse on retry, key rotation on `VALIDATION_ERROR`, and `isCorrect: false` summary branch untested | medium | patch | `tests/unit/diagnostic-ui.test.tsx` |
| verification-gap | `getCompletedDiagnosticResults()` populated joins/sorting unverified in unit & integration tests | medium | patch | `tests/unit/practice-scoring.test.ts`, `tests/integration/diagnostic-readiness.test.ts` |
| verification-gap | `skip_diagnostic_onboarding` post-completion `22023` guard and `mapSkipRpcValidationError` untested | medium | patch | `tests/unit/skill-profile.test.ts`, `tests/integration/diagnostic-readiness.test.ts` |
| verification-gap | `WorkspacePage`/`ReadinessCard` `loadError` & `"Stale"` states + `recomputeMyReadinessScore` writes/conflicts & `*ById` invalid UUIDs untested | medium | patch | `tests/unit/workspace-page.test.tsx`, `tests/unit/readiness-scoring.test.ts`, `tests/unit/practice-queries.test.ts`, `tests/unit/actions.test.ts` |
| blind-hunter | `src/app/(focus)/layout.tsx` hardcodes `/diagnostic` in `requireStudentOrRedirect("/diagnostic")` | low | defer | `_bmad-output/implementation-artifacts/deferred-work.md` |

## Verification

**Prerequisite:** `.env.local` populated, migrations `20261214000001`–`20261216000003` applied, and `npm run seed` run against hosted Supabase after owner confirmation; else report `test:integration` and `test:e2e` as not run.

**Commands:**
- `npm run lint && npm run typecheck && npx next build --webpack` -- expected: 0 errors
- `npm run test:unit` -- expected: all unit tests pass
- `npm run test:integration` -- expected: live DB grading, `AD-9` math, idempotency, RLS, and `authz_denied` tests pass
- `npm run test:e2e` -- expected: `/diagnostic` completion, skip self-rating, exit dialog, and `/workspace` readiness card tests pass
