---
title: 'Story 2.1: Generate personalized Roadmap over the canonical taxonomy'
type: 'feature'
created: '2026-12-21'
status: 'done'
baseline_commit: '2399b7de5a2a93463194f3ee87b1ac8aa20d72a6'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-2-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Students with an active `TargetGoal` and baseline profile have no persisted `Roadmap` or ordered `RoadmapItem` sequence over the 19 canonical `TopicModule`s.

**Approach:** Add `roadmaps` and `roadmap_items` (`SELECT`-only RLS, `SECURITY DEFINER` RPC), build a deterministic personalization engine in `src/modules/roadmap/`, auto-generate on goal/diagnostic/skip commits plus `/workspace` load, and render a `"Your roadmap"` preview card on `/workspace`.

**Decisions (2026-12-21):**
- **Trigger (`1-A`):** Generate/sync on `saveTargetGoalAction`, `submitDiagnosticAction`, `skipDiagnosticAction`, and idempotent `ensureMyRoadmap()` on `/workspace`.
- **Ordering (`2-A`):** Weight categories by `TargetTier` (`faang_big_tech`: DSA > Core CS > Aptitude; `product_startups`: interleaved DSA + Core CS > Aptitude; `service_campus`: Aptitude > Core CS > DSA); order diagnostic gaps / `beginner` before `intermediate`/unattempted and `confident`/passed, tie-break by `sort_order` (then `id`); all initial items `'available'`.
- **UI (`3-A`):** Show `"Your roadmap"` preview on `/workspace` (`19 topics`, badge, top 4 items); defer `/roadmap`, Sidebar link, and `WeakTopicFlag` queue to Story 2.2.

## Boundaries & Constraints

**Always:**
- One `Roadmap` per `(student_id, target_goal_id)` (`target_goal_id` unique, `ON DELETE CASCADE` to `students` and `target_goals`); contiguous `position` `1..N` over all published non-archived `TopicModule`s.
- `SELECT`-only RLS (`auth.uid() = student_id`); write only via `SECURITY DEFINER` `commit_student_roadmap` RPC checking `auth.uid()` and confirmed email. Never import `createAdminClient()` in `src/modules/roadmap/`.
- Enforce `assertStudentOwnership` (`AD-7`, `INV-3`) in `getRoadmapById` / `getRoadmapItemById` (`'roadmap' | 'roadmap_item'`), returning `FORBIDDEN` + writing `audit_events`.
- Preserve `'mastered'` item status by `topic_module_id` on regeneration. Never return `{ ok: true }` before Postgres commits (`INV-1`); log secondary sync errors after primary goal/diagnostic commits so `ensureMyRoadmap()` heals on `/workspace`.

**Never:**
- Mutate `topic_modules` (`AD-6`), build `/roadmap` or `weak_topic_flags` (`Story 2.2`), or import `@/modules/practice` barrel in `roadmap/` (import `@/modules/practice/attempts` directly).

## I/O & Edge-Case Matrix

| Scenario | Input | Expected Output | Errors |
|----------|-------|-----------------|--------|
| Diagnostic (`E02-REQ-02`) | Goal + diagnostic attempts | `diagnostic`: missed topics first (`diagnostic`, lowest accuracy first), unattempted (`default`), passed (`diagnostic`) | Unauth -> `UNAUTHORIZED` |
| Self-rating (`E02-REQ-06`) | Goal + `skill_profile_entries` | `self_rating`: `beginner -> intermediate -> confident`, tier + `sort_order` tie-break | No goal -> `VALIDATION_ERROR` |
| Default (`E02-REQ-03`) | Goal only (no attempts/profile) | `default`: tier-weighted canonical order (`faang_big_tech`, `product_startups`, `service_campus`) | DB fail -> `SERVICE_UNAVAILABLE` |
| Regen / Retry | Diagnostic post-skip, new goal, retry | Upgrades mode / binds new goal, retains `'mastered'`, zero duplicates | Bad JSON -> SQL `22023` |
| Authz (`INV-3`) | Non-owner or invalid ID | `FORBIDDEN` + `authz_denied` in `audit_events` | Unauth -> `UNAUTHORIZED` |
| `/workspace` | Active goal + roadmap or error | Calibration badge, top 4 upcoming topics, `19 topics` | Error -> `Alert` + `"Try again"` |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20261217000001_roadmaps_and_roadmap_items.sql` -- `roadmaps`, `roadmap_items`, deferrable `(roadmap_id, position)` unique constraint, triggers, `SELECT`-only RLS, `commit_student_roadmap` RPC.
- `src/modules/roadmap/{types,prioritizer,queries,generator,index}.ts` -- types, `computePersonalizedRoadmapOrder()`, `getMyActiveRoadmap()`, `getRoadmapById()`, `getRoadmapItemById()`, `generateOrSyncMyRoadmap()`, `ensureMyRoadmap()`.
- `src/modules/onboarding/actions.ts` (`lines 340-507`) -- call `generateOrSyncMyRoadmap()` best-effort after goal/diagnostic/skip commits.
- `src/components/workspace/roadmap-preview-card.tsx`, `src/app/(app)/workspace/page.tsx` -- `"Your roadmap"` card + error retry.
- `tests/unit/{roadmap-prioritizer,roadmap-queries,actions,workspace-page}.test.*`, `tests/integration/roadmap-generation.test.ts` -- full test coverage.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261217000001_roadmaps_and_roadmap_items.sql` -- `roadmaps`, `roadmap_items`, RLS, triggers, and `commit_student_roadmap` RPC -- DB schema.
- [x] `src/modules/roadmap/{types,prioritizer}.ts` -- types and pure `computePersonalizedRoadmapOrder()` across all 3 modes & 3 tiers -- prioritization.
- [x] `src/modules/roadmap/{queries,generator,index}.ts` -- `getMyActiveRoadmap`, `getRoadmapById`, `getRoadmapItemById`, `generateOrSyncMyRoadmap`, `ensureMyRoadmap` -- service.
- [x] `src/modules/onboarding/actions.ts` -- trigger `generateOrSyncMyRoadmap()` after goal, diagnostic, and skip commits -- onboarding hooks.
- [x] `src/components/workspace/roadmap-preview-card.tsx`, `src/app/(app)/workspace/page.tsx` -- `"Your roadmap"` card with retry on `/workspace` -- UI surface.
- [x] `tests/unit/{roadmap-prioritizer,roadmap-queries,actions,workspace-page}.test.*`, `tests/integration/roadmap-generation.test.ts` -- ordering, idempotency, `'mastered'`, RLS/RPC, `INV-3`, UI tests -- verification.

**Acceptance Criteria:**
- Given an active `TargetGoal`, saving a goal, completing diagnostic, or skipping commits a 19-item `Roadmap` ordered by diagnostic gaps -> self-ratings -> tier-weighted default order and previews it on `/workspace`.
- Given cross-student or invalid IDs to `getRoadmapById` / `getRoadmapItemById`, `{ ok: false, error: { code: "FORBIDDEN" } }` returns and `authz_denied` logs to `audit_events`.

## Implementation Notes
- Implemented Story 2.1 (`roadmaps` and `roadmap_items` schema with `SELECT`-only RLS & `commit_student_roadmap` RPC, pure `computePersonalizedRoadmapOrder()` over `diagnostic` / `self_rating` / `default` modes across `faang_big_tech`, `product_startups`, and `service_campus`, ownership-checked `getRoadmapById` / `getRoadmapItemById`, `generateOrSyncMyRoadmap` / `ensureMyRoadmap`, onboarding hooks in `src/modules/onboarding/actions.ts`, and `RoadmapPreviewCard` + shared `WorkspaceLoadErrorAlert` refactored from `src/components/workspace/readiness-card.tsx` on `/workspace`).
- Step 4 review patches hardened `commit_student_roadmap` against client-supplied `status` / `priority_source` tampering & 32-bit `position` overflow, added archived-topic self-healing and `mock_weak` preservation in `generator.ts`, enforced auth/UUID scoping in `loadRoadmapItemsWithTopics`, filtered unpublished/unscored attempts in `prioritizer.ts`, and deduplicated `/workspace` goal RPCs.
- Verified after Step 4 patches: `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit -- --maxWorkers=2` (`27` files, `181` tests passed), and `npx next build --webpack` (0 errors; `--webpack` used due to proxy CA restriction on Turbopack Google Fonts fetch).
- Not run locally: `tests/integration/roadmap-generation.test.ts` (and prior Epic 1 integration/E2E suites) require hosted Supabase credentials in `.env.local`, applied migrations (`20261214000001`–`20261217000001`), and `npm run seed`.

## Spec Change Log

## Review Triage Log
| Layer | Finding | Severity | Disposition | Target |
| --- | --- | --- | --- | --- |
| blind-hunter | `commit_student_roadmap` trusts client-supplied `status` (`mastered`/`locked`) and `priority_source` (`mock_weak`) despite `grant execute to authenticated` | high | patch | `supabase/migrations/20261217000001_roadmaps_and_roadmap_items.sql` |
| blind / edge / vgap | Archiving a `TopicModule` causes `attachTopicsToRoadmapItems` -> `loadRoadmapItemsWithTopics` to fail with `SERVICE_UNAVAILABLE` before `ensureMyRoadmap` can heal | high | patch | `src/modules/roadmap/generator.ts` |
| blind-hunter | `generateOrSyncMyRoadmap` unconditionally overwrites existing `mock_weak` items when `ensureMyRoadmap` would preserve them | medium | patch | `src/modules/roadmap/generator.ts` |
| blind / edge | Raw Postgres `22023` error leaks to UI, `42501` maps to `SERVICE_UNAVAILABLE`, truncated RPC items pass, >9-digit `position` throws `22003` overflow | medium | patch | `src/modules/roadmap/generator.ts`, `supabase/migrations/20261217000001_roadmaps_and_roadmap_items.sql` |
| blind / edge | Exported `loadRoadmapItemsWithTopics` skips `requireStudent` and UUID validation when `prefetchedModules` is supplied | medium | patch | `src/modules/roadmap/queries.ts` |
| blind / edge | `computePersonalizedRoadmapOrder` keeps `diagnostic` mode on non-published attempts, emits `NaN` on unknown skill `level`, tags omitted category `self_rating` | medium | patch | `src/modules/roadmap/prioritizer.ts` |
| blind-hunter | Redundant unique constraint `roadmaps_student_target_goal_uidx` alongside `target_goal_id unique` | low | patch | `supabase/migrations/20261217000001_roadmaps_and_roadmap_items.sql` |
| blind-hunter | `WorkspacePage` triggers duplicate `expire_elapsed_target_goals` RPC via `ensureMyRoadmap` with goal-expiry race | medium | patch | `src/modules/roadmap/generator.ts`, `src/app/(app)/workspace/page.tsx` |
| blind / edge | `RoadmapPreviewCard` shows `"All topics mastered."` for `locked`/empty items; `WorkspaceLoadErrorAlert` lacks section title | medium | patch | `src/components/workspace/{roadmap-preview-card,readiness-card,workspace-load-error-alert}.tsx` |
| blind / vgap | Missing unit & integration tests (`isRoadmapInSync` drift & `mock_weak`, `commit_student_roadmap` cross-student/unconfirmed/overflow/forged status, prioritizer & UI branches) | medium | patch | `tests/unit/{roadmap-queries,roadmap-prioritizer,workspace-page}.test.*`, `tests/integration/roadmap-generation.test.ts` |
| blind-hunter | Code Map omitted `workspace-load-error-alert.tsx` & `readiness-card.tsx` refactor | low | dismiss | Record in Step 5 `Implementation Notes` |
