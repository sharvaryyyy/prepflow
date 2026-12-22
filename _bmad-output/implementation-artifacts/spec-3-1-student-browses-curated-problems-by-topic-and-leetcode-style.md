---
title: 'Story 3.1: Student browses curated problems by topic and LeetCode-style difficulty'
type: 'feature'
created: '2026-12-21'
status: 'done'
baseline_commit: '2ec9677'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Only 9 diagnostic MCQs exist in `practice_items`, and PrepFlow has no curated problem bank across all 19 canonical topics or `/practice` catalog where students filter problems by topic, difficulty, and solve status.

**Approach:** Seed 38 original CC-BY-4.0 curated `PracticeItem`s (2 per `TopicModule` across all 19 canonical topics) with `practice_item_answer_keys`, add catalog query + solve-status derivation in `src/modules/practice/`, install shadcn `table`, ship `/practice` with URL search-param filtering, add `"Practice"` to Sidebar/TopBar, and link `"Practice this topic"` from `/roadmap`.

**Decisions (2026-12-21):**
- **Seed Scope (`1-A`):** Add 38 non-diagnostic curated items (`is_diagnostic: false`: DSA `coding`/`mcq`, Core CS `mcq`/`concept`, Aptitude `mcq` across `easy`/`medium`/`hard`, 2 per topic across 19 topics; 47 total items with diagnostic) plus 38 matching answer keys.
- **Catalog Filtering (`2-A`):** Exclude `is_diagnostic = true` items from `/practice`; derive solve status (`solved`, `attempted`, `unsolved`) from the authenticated student's `practice_attempts`; drive filters via URL `searchParams` (`/practice?topic=...&difficulty=...&status=...`).
- **UI & Links (`3-A`):** Use shadcn `Table` (`table`) for `/practice`, add `"Practice"` (`Code2` icon) to `AppSidebar` + `AppShell`, and add `"Practice this topic"` links inside `/roadmap` accordion panels (keeping `/practice/[id]` solver navigation cleanly scoped to Story 3.2 without 404 links).

## Boundaries & Constraints

**Always:**
- Every seeded topic, item, and answer key carries non-blank `source` & `license` (`CC-BY-4.0`); validate >= 2 curated non-diagnostic items per published `TopicModule` in `validateCanonicalSeedDataset()`.
- `listPracticeCatalog` / `getPracticeItemById` must call `requireStudent()`, filter `status = 'published'` & `archived_at is null` on both item & parent topic, never query `practice_item_answer_keys`, and derive `solveStatus` strictly from the authenticated student's own `practice_attempts` (`INV-3`, `AD-8`).
- `listDiagnosticPracticeItems()` continues returning only the 9 `is_diagnostic = true` items.

**Never:**
- Seed copied third-party problem statements/solutions (`AD-15`), expose `reference_solution` / `correct_option_id` / `explanation` in catalog payloads (`AD-8`), or create broken `/practice/[id]` links before Story 3.2.

## I/O & Edge-Case Matrix

| Scenario | Input | Expected Output | Errors |
|----------|-------|-----------------|--------|
| Seed dataset (`E03-REQ-01`) | `CANONICAL_SEED_DATASET` | 19 topics, 47 items (9 diag + 38 practice), 47 answer keys, `>= 2` practice items per topic | Blank source/license or missing key throws |
| Catalog filters (`E03-REQ-02`) | `/practice?topic=dsa-arrays-hashing&difficulty=medium&status=solved` | Matching non-diagnostic items sorted canonically with difficulty badge & student `solveStatus` | Unknown filter params safely ignored / all |
| Solve status (`INV-3`) | Student A solved item, Student B didn't | Student A sees `Solved`; Student B sees `Unsolved` | Unauth -> `UNAUTHORIZED` |
| Empty filter match | Combination matching 0 items | shadcn `Empty` with `"Clear filters"` action | DB fail -> `WorkspaceLoadErrorAlert` |
| Cross-surface nav | `/roadmap` topic accordion panel | `"Practice this topic"` links to `/practice?topic={id}`; Sidebar highlights `"Practice"` | N/A |

</frozen-after-approval>

## Code Map

- `src/components/ui/table.tsx` -- shadcn `Table` primitive (`DESIGN.md#components`).
- `supabase/seed/canonical-content.ts` -- 38 curated non-diagnostic `PracticeItem`s + `answerKeys` + coverage check in `validateCanonicalSeedDataset`.
- `src/modules/practice/{types,queries,index}.ts` -- `PracticeSolveStatus`, `PracticeCatalogEntry`, `listPracticeCatalog()`, `getPracticeItemById()`.
- `src/components/shell/{app-sidebar,app-shell}.tsx`, `src/components/roadmap/roadmap-view.tsx` -- `"Practice"` nav item/TopBar + `"Practice this topic"` link.
- `src/components/practice/practice-catalog-view.tsx`, `src/app/(app)/practice/page.tsx` -- `/practice` SSR route & filterable `Table`.
- `tests/unit/{seed-validation,practice-queries,practice-ui,account-menu-shell,roadmap-ui}.test.*` -- seed, catalog filter/isolation, nav, and UI tests.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ui/table.tsx` -- install via shadcn CLI -- UI primitive.
- [x] `supabase/seed/canonical-content.ts` -- add 38 curated items (2 per topic across 19 topics) & keys with coverage check -- canonical seed.
- [x] `src/modules/practice/{types,queries,index}.ts` -- `listPracticeCatalog()` (filters + `solveStatus` derivation) & `getPracticeItemById()` -- practice service.
- [x] `src/components/shell/{app-sidebar,app-shell}.tsx`, `src/components/roadmap/roadmap-view.tsx` -- add `"Practice"` nav/TopBar & `"Practice this topic"` links -- navigation.
- [x] `src/components/practice/practice-catalog-view.tsx`, `src/app/(app)/practice/page.tsx` -- `/practice` SSR route, URL filters, `Table`, `Empty`/error states -- UI page.
- [x] `tests/unit/{seed-validation,practice-queries,practice-ui,account-menu-shell,roadmap-ui}.test.*` -- verify seed coverage, filtering, isolation, nav, and UI -- verification.

**Acceptance Criteria:**
- Given a student visiting `/practice` with `topic`, `difficulty`, or `status` filters, only matching published non-diagnostic `PracticeItem`s render with difficulty badges and that student's `Solved`/`Attempted`/`Unsolved` status.
- Given `CANONICAL_SEED_DATASET`, `validateCanonicalSeedDataset()` passes with provenance on all rows and >= 2 curated non-diagnostic items per published `TopicModule`.

## Implementation Notes
- Implemented Story 3.1 (`src/components/ui/table.tsx`, 38 original curated `CC-BY-4.0` non-diagnostic `PracticeItem`s + `CANONICAL_ANSWER_KEYS` across all 19 topics in `supabase/seed/canonical-content.ts` with `validateCanonicalSeedDataset()` enforcement, `listPracticeCatalog()` & `getPracticeItemById()` in `src/modules/practice/queries.ts`, `"Practice"` nav item/TopBar in `AppSidebar`/`AppShell`, `"Practice this topic"` links in `RoadmapView`, and `/practice` SSR route + `PracticeCatalogView`).
- Automated Step 4 subagent review passes (`blind-hunter`, `edge-case-hunter`, `verification-gap`) failed to execute due to `RESOURCE_EXHAUSTED (code 429)` quota limit; parent agent directly inspected `src/modules/practice/queries.ts`, `src/app/(app)/practice/page.tsx`, and `src/components/practice/practice-catalog-view.tsx`, fixing `handleTopicChange` clearing stale `category` filter and gating `"Clear filters"` on `hasActiveFilters`.
- Verified after final edit: `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit -- --maxWorkers=2` (`31` files, `204` tests passed), and `npx next build --webpack` (`ƒ /practice` built; `--webpack` used due to proxy CA restriction on Turbopack Google Fonts fetch).
- Not run locally: `npm run seed` and integration/E2E suites require hosted Supabase credentials in `.env.local` and applied migrations.

## Spec Change Log

## Review Triage Log
| Layer | Finding | Severity | Disposition | Target |
| --- | --- | --- | --- | --- |
| subagent-quota | Automated Step 4 `blind-hunter`, `edge-case-hunter`, `verification-gap` subagents returned `RESOURCE_EXHAUSTED (code 429)` quota limit | n/a | manual-check | Performed direct parent inspection of `queries.ts`, `page.tsx`, and `practice-catalog-view.tsx` |
| parent-review | `handleTopicChange` retained stale `category` filter when selecting a topic; `Empty` showed `"Clear filters"` when `totalPublishedCount === 0` | medium | patch | `src/components/practice/practice-catalog-view.tsx` |
