---
title: 'Story 2.2: Student views roadmap milestones and weak-topic priority updates'
type: 'feature'
created: '2026-12-21'
status: 'done'
baseline_commit: '6c08d3a'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-2-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Students lack a `/roadmap` view showing each `TopicModule`'s status and completion %, and mocks lack a `WeakTopicFlag` / `enqueueRecovery` queue to promote weak topics without duplicates.

**Approach:** Add shadcn `accordion` & `checkbox`, `weak_topic_flags` (`enqueue_weak_topic_recovery`, `set_roadmap_item_mastery` RPCs), `enqueueRecovery` / `getWeakTopicFlagById` / progress math in `src/modules/roadmap/`, `/roadmap` UI + Sidebar/TopBar nav, and `/workspace` link.

**Decisions (2026-12-21):**
- **Completion (`1-A`):** `Checkbox` toggles `available` <-> `mastered` via RPC (resolving open flags on mastery); per-topic `Progress` renders `100%` when `'mastered'` else attempt `%` (`distinct correct items / published topic items`, `0%` default) plus overall Roadmap `%`.
- **Recovery (`2-A`):** `enqueueRecovery` moves newly flagged topics to pos `1` (`priority_source = 'mock_weak'`), reopens `'mastered'` -> `'available'`, inserts missing modules, dedupes `(student_id, topic_module_id) WHERE resolved_at IS NULL`, with nullable `source_mock_attempt_id uuid` (FK deferred to Story 4.1).
- **UI & Nav (`3-A`):** `/roadmap` uses `Accordion` items, `"Needs recovery"` `Badge` for `mock_weak`/open flags, shadcn `Empty`, Sidebar `"Roadmap"` + TopBar title, and `"View full roadmap"` on `/workspace`.

## Boundaries & Constraints

**Always:**
- `SELECT`-only RLS (`auth.uid() = student_id`) on `weak_topic_flags` (`ON DELETE CASCADE` to `students`, `ON DELETE RESTRICT` to `topic_modules`); mutate `weak_topic_flags` / `roadmap_items` only via `SECURITY DEFINER` RPCs checking confirmed `auth.uid()`.
- Enforce `assertStudentOwnership` (`INV-3`, `AD-7`) in `getWeakTopicFlagById` (`'weak_topic_flag'`), returning `FORBIDDEN` + logging `authz_denied`.
- Keep `enqueueRecovery` idempotent per open `(student_id, topic_module_id)` (`E02-REQ-07`) and emit `weak_topic_flagged` once per new open flag.
- Never mutate `topic_modules` (`AD-6`), flip mastery optimistically before commit (`INV-1`), or import `@/modules/roadmap` in `practice/attempts.ts` (put item-count helper there to avoid cycles).

**Never:**
- Implement `mock_attempts` FK / timed mocks (`Story 4.1`), or `PracticeItem` solver workspace (`Story 3.1`).

## I/O & Edge-Case Matrix

| Scenario | Input | Expected Output | Errors |
|----------|-------|-----------------|--------|
| `/roadmap` (`E02-REQ-04`) | Active roadmap + attempts | `Accordion` items with status `Badge`, `Progress` (`%`), `Checkbox`; `100%` if `'mastered'` else attempt `%` | No roadmap -> shadcn `Empty` |
| Toggle (`INV-1`) | Click `Checkbox` | `set_roadmap_item_mastery` commits `'mastered'`/`'available'`, resolves open flag, revalidates | DB error -> `Alert`, no flip |
| New flag (`E02-REQ-05`) | `enqueueRecovery({ topicModuleId })` | Inserts open flag, moves topic (or `'mastered'`/missing) to pos `1` (`'available'`, `'mock_weak'`), emits `weak_topic_flagged` | Bad/archived topic -> `VALIDATION_ERROR` |
| Duplicate (`E02-REQ-07`) | Second `enqueueRecovery` for open topic | Keeps 1 `weak_topic_flags` row & 1 queue entry; zero duplicates | No active goal -> `VALIDATION_ERROR` |
| Authz (`INV-3`) | Non-owner or bad `flagId` | `FORBIDDEN` + `authz_denied` in `audit_events` | Unauth -> `UNAUTHORIZED` |

</frozen-after-approval>

## Code Map

- `src/components/ui/{accordion,checkbox}.tsx` -- shadcn UI primitives (`DESIGN.md`).
- `supabase/migrations/20261217000002_weak_topic_flags_and_roadmap_updates.sql` -- `weak_topic_flags`, partial unique index, triggers, `SELECT`-only RLS, `enqueue_weak_topic_recovery` & `set_roadmap_item_mastery` RPCs.
- `src/modules/practice/{attempts,index}.ts` -- `listPublishedPracticeItemCountsByTopic()`.
- `src/modules/roadmap/{types,recovery,progress,actions,index}.ts` -- `WeakTopicFlagRecord`, `RoadmapItemWithProgress`, `enqueueRecovery`, `listMyOpenWeakTopicFlags`, `getWeakTopicFlagById`, `enrichRoadmapWithProgress`, `toggleRoadmapMilestoneAction`.
- `src/components/shell/{app-sidebar,app-shell}.tsx`, `src/components/workspace/roadmap-preview-card.tsx` -- `"Roadmap"` nav link/TopBar + `"View full roadmap"` link.
- `src/components/roadmap/roadmap-view.tsx`, `src/app/(app)/roadmap/page.tsx` -- `/roadmap` UI + `Empty`/error states.
- `tests/unit/{roadmap-recovery,roadmap-progress,roadmap-ui,account-menu-shell,workspace-page}.test.*`, `tests/integration/roadmap-recovery.test.ts` -- full test coverage.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ui/{accordion,checkbox}.tsx` -- install via shadcn CLI/MCP -- UI primitives.
- [x] `supabase/migrations/20261217000002_weak_topic_flags_and_roadmap_updates.sql` -- `weak_topic_flags`, RLS, `enqueue_weak_topic_recovery`, and `set_roadmap_item_mastery` RPCs -- DB schema.
- [x] `src/modules/practice/{attempts,index}.ts` & `src/modules/roadmap/{types,recovery,progress,actions,index}.ts` -- item counts, recovery queue, mastery toggle, progress math -- backend services.
- [x] `src/components/shell/{app-sidebar,app-shell}.tsx`, `src/components/workspace/roadmap-preview-card.tsx`, `src/components/roadmap/roadmap-view.tsx`, `src/app/(app)/roadmap/page.tsx` -- navigation, preview link, `/roadmap` UI -- UI surfaces.
- [x] `tests/unit/{roadmap-recovery,roadmap-progress,roadmap-ui,account-menu-shell,workspace-page}.test.*`, `tests/integration/roadmap-recovery.test.ts` -- progress %, toggles, `enqueueRecovery` queue/reopen/dedupe, RLS/RPC, `INV-3`, UI -- verification.

**Acceptance Criteria:**
- Given an active `Roadmap`, `/roadmap` renders each `TopicModule`'s status, `Progress` (`%`), and interactive mastery `Checkbox` matching Postgres state (`INV-1`).
- Given a `WeakTopicFlag` passed to `enqueueRecovery`, the topic moves to position `1` (`'available'`, `'mock_weak'`), reopens mastered topics or inserts missing ones, and duplicate calls preserve a single open entry.

## Implementation Notes
- Implemented Story 2.2 (`src/components/ui/{accordion,checkbox}.tsx`, `weak_topic_flags` table + `enqueue_weak_topic_recovery` + `set_roadmap_item_mastery` RPCs in `20261217000002_weak_topic_flags_and_roadmap_updates.sql`, `listPublishedPracticeItemCountsByTopic` in `src/modules/practice/attempts.ts`, `enqueueRecovery`/`listMyOpenWeakTopicFlags`/`getWeakTopicFlagById`/`enrichRoadmapWithProgress`/`toggleRoadmapMilestoneAction` in `src/modules/roadmap/`, `"Roadmap"` link/title in `AppSidebar`/`AppShell`, `"View full roadmap"` in `RoadmapPreviewCard`, and `/roadmap` page + `RoadmapView`).
- Step 4 review patches fixed `"Needs recovery"` / recovery banner clearance on mastery (`status !== "mastered"`), re-promoted duplicate open weak-topic flags to position `1`, preserved open weak-topic flags in `commit_student_roadmap`, added active-goal validation to `set_roadmap_item_mastery`, tracked `pendingItemIds` concurrently in `RoadmapView`, fixed `<AccordionPrimitive.Header>` width & valid HTML5 `<span>` markup inside `<AccordionTrigger>`, rejected non-string/blank `sourceMockAttemptId`, clamped `solvedItemsCount`, and deduplicated progress helpers.
- Verified after final edit: `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit -- --maxWorkers=2` (`30` files, `194` tests passed), and `npx next build --webpack` (0 errors; `/roadmap` built; `--webpack` used due to proxy CA restriction on Turbopack Google Fonts fetch).
- Not run locally: `tests/integration/roadmap-recovery.test.ts` (and prior Epic 1/2.1 integration/E2E suites) require hosted Supabase credentials in `.env.local`, applied migrations (`20261214000001`–`20261217000002`), and `npm run seed`.

## Spec Change Log

## Review Triage Log
| Layer | Finding | Severity | Disposition | Target |
| --- | --- | --- | --- | --- |
| blind / edge / vgap | Mastered `mock_weak` items still display `"Needs recovery"` badge and recovery banner; test comment never asserts badge cleared | high | patch | `src/components/roadmap/roadmap-view.tsx`, `tests/unit/roadmap-ui.test.tsx` |
| blind-hunter | Duplicate `enqueueRecovery` for an already-open topic keeps old position instead of re-promoting to position `1` | medium | patch | `supabase/migrations/20261217000002_weak_topic_flags_and_roadmap_updates.sql` |
| blind / edge | Concurrent checkbox toggles race on single `pendingItemId` and `router.refresh()` prop updates; `<AccordionPrimitive.Header>` misses `flex-1 min-w-0` and `<div>` nested inside `<button>` | medium | patch | `src/components/roadmap/roadmap-view.tsx`, `src/components/ui/accordion.tsx` |
| blind-hunter | `commit_student_roadmap` regeneration overwrites active `mock_weak` positions when `generation_mode` or topic catalog changes | medium | patch | `supabase/migrations/20261217000001_roadmaps_and_roadmap_items.sql` |
| edge-case-hunter | `set_roadmap_item_mastery` lacks active `target_goals` check, allowing historical items to resolve active flags | medium | patch | `supabase/migrations/20261217000002_weak_topic_flags_and_roadmap_updates.sql` |
| blind / edge | Progress calculation duplicated between `progress.ts` and `roadmap-view.tsx`; `solvedItemsCount` can exceed `totalItemsCount` | medium | patch | `src/modules/roadmap/progress.ts`, `src/components/roadmap/roadmap-view.tsx` |
| blind / edge | `enqueueRecovery` coerces invalid/blank `sourceMockAttemptId` to `null`; `getWeakTopicFlagById` invalid-UUID branch misses explicit return | medium | patch | `src/modules/roadmap/recovery.ts` |
| blind-hunter | `RoadmapPreviewCard` lacks `"Needs recovery"` cue on `mock_weak` items in `/workspace` | low | patch | `src/components/workspace/roadmap-preview-card.tsx` |
| blind-hunter | `toggleRoadmapMilestoneAction` returns `VALIDATION_ERROR` vs `FORBIDDEN` (`AD-7` governs reads by ID) | low | dismiss | Consistent with `INV-3` read-by-ID pattern |
| verification-gap | Missing tests for unmastering (`mastered: false`), `RoadmapPage` error branches, `hasActiveGoal` empty state, `sourceMockAttemptId` / archived-topic / unauth integration checks | medium | patch | `tests/unit/roadmap-ui.test.tsx`, `tests/unit/roadmap-progress.test.ts`, `tests/unit/roadmap-recovery.test.ts`, `tests/unit/workspace-page.test.tsx`, `tests/integration/roadmap-recovery.test.ts` |
