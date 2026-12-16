---
title: 'Story 1.3: Seed canonical topic taxonomy and diagnostic item set'
type: 'feature'
created: '2026-12-15'
status: 'done'
baseline_commit: '9fd48dd2d2ba4ca836fd6cc153fb3b130758d20f'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** PrepFlow has no canonical `TopicModule` taxonomy (`DSA`, `Core CS`, `Aptitude`) or diagnostic `PracticeItem` set, blocking baseline diagnostic calibration (Story 1.2) and roadmap ordering (Story 2.1).

**Approach:** Add a SQL migration for `topic_modules`, `practice_items`, and isolated `practice_item_answer_keys` with RLS and provenance constraints, an idempotent `supabase/seed/` dataset of original PrepFlow topics and `<= 10`-minute diagnostic MCQs, and server read services in `src/modules/roadmap/` and `src/modules/practice/`.

## Boundaries & Constraints

**Always:**
- Enable RLS on `topic_modules`, `practice_items`, and `practice_item_answer_keys`.
- Grant `SELECT`-only to `authenticated` on `topic_modules` and `practice_items` (no `anon` or writes); revoke all access on `practice_item_answer_keys` from `anon` and `authenticated` (`AD-8`).
- Use `text` slug PKs, `archived_at` soft-delete (`published` | `archived`), `difficulty` (`easy` | `medium` | `hard`), `format` (`mcq` | `concept` | `coding`), and non-empty `source` and `license` on every row (`AD-6`, `AD-15`).
- Author 100% original content (Striver A-Z / PrepInsta structure only) across `dsa`, `core_cs`, and `aptitude`, with a `<= 10`-minute diagnostic `mcq` set (`>= 5` items covering all 3 categories and difficulty tiers).
- Confine service-role writes to `supabase/seed/`, and never expose answer keys or solutions in `practice_items` or student read services.
- Test against hosted Supabase only; ask before applying migrations or seeding, and clean up only tagged test artifacts.

**Never:**
- Diagnostic/goal UI or `PracticeAttempt`/`TargetGoal`/`Roadmap` tables (Stories `1.2`, `2.1`, `3.1`).
- `NEXT_PUBLIC_` service-role exposure, pushes, or copied third-party problem text.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Seed idempotency | Run `seedCanonicalContent()` twice | Same row counts across all 3 tables; zero duplicates | Upsert by `id` |
| Missing provenance | Blank `source` or `license` | Rejected by TS validator and SQL `CHECK` (`23514`) | Seed aborts cleanly |
| Answer-key isolation | Student queries `practice_item_answer_keys` or calls `listDiagnosticPracticeItems()` | DB denies table; read API omits keys/solutions | Unauth caller gets `UNAUTHORIZED` |
| Archived content | Topic or item is `archived` / `archived_at` set | Hidden from `listTopicModules()` and `listDiagnosticPracticeItems()` | Row kept in DB |
| Write & anon denial | `anon` reads or `authenticated` writes content tables | Denied by Postgres grants/RLS (`42501`) | Zero rows returned/mutated |
| Bad taxonomy tag | Missing `topic_module_id` or invalid `difficulty`/`format` | Rejected by TS validator and FK (`23503`) / `CHECK` (`23514`) | Seed aborts |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20261214000001_students.sql`, `20261214000002_audit_and_events.sql` -- RLS patterns and `pg_tables.rowsecurity = true`.
- `eslint.config.mjs` -- exempts `supabase/seed/**` from `admin.ts` restriction; `roadmap`/`practice` use SSR `createClient()`.
- `src/modules/onboarding/{require-student,types}.ts` -- `requireStudent()` and `ActionResult<T>`.
- `package.json` -- add `"seed"` script for `supabase/seed/run.ts` (Node 24; no `"server-only"` in `supabase/seed/`).
- `tests/integration/students-rls.test.ts` -- asserts `rowsecurity = true` on all `public` tables.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261215000001_content_taxonomy.sql` -- create `topic_modules`, `practice_items`, `practice_item_answer_keys` with FK/CHECK (`source`, `license`, `difficulty`, `format`, `status`, `archived_at`), `updated_at` triggers, RLS, `authenticated` `SELECT`-only on content, and zero student grants on answer keys.
- [x] `supabase/seed/{canonical-content,run}.ts` & `package.json` -- author original `TopicModule`s (`dsa`, `core_cs`, `aptitude`) + `<= 10`-min diagnostic `mcq` items + answer keys, validate invariants, export `seedCanonicalContent()`, and add `npm run seed`.
- [x] `src/modules/roadmap/{types,queries,index}.ts` -- `TopicModule` types and `listTopicModules()` (requires `requireStudent()`, published ordered by `sort_order`).
- [x] `src/modules/practice/{types,queries,index}.ts` -- `PracticeItem` types (no answer keys) and `listDiagnosticPracticeItems()` (requires `requireStudent()`, published diagnostic items).
- [x] `tests/unit/{seed-validation,roadmap-queries,practice-queries}.test.ts` -- cover provenance, tag, duration, idempotent upserts, archived filtering, and key omission.
- [x] `tests/integration/content-taxonomy.test.ts` -- verify `rowsecurity = true`, idempotent seeding, `authenticated` `SELECT`-only, `anon` denial, answer-key isolation, and constraints.

**Acceptance Criteria:**
- Given `seedCanonicalContent()` runs once or more, every diagnostic item tags an existing `TopicModule`, every row carries `source` and `license`, and zero duplicates exist.
- Given a confirmed student, `listTopicModules()` and `listDiagnosticPracticeItems()` return published records without answer keys, and `practice_item_answer_keys` access is denied.
- Given `src/modules/roadmap/` and `src/modules/practice/`, `npm run lint` confirms neither imports `admin.ts`.

## Implementation Notes

### Implementation Summary, 2026-12-15

- Implemented `supabase/migrations/20261215000001_content_taxonomy.sql`, `supabase/seed/{canonical-content,run}.ts` (`19` topics across `dsa`, `core_cs`, `aptitude`; `9` diagnostic MCQs totaling `540s` + `9` answer keys, `CC-BY-4.0`), `src/modules/roadmap/`, `src/modules/practice/`, unit tests, and live-DB integration tests.
- Enabled `"allowImportingTsExtensions": true` in `tsconfig.json`, tightened `engines.node` to `">=22.18.0"`, and added `"seed": "node supabase/seed/run.ts"` in `package.json`.
- Post-review patches applied and verified locally (`npm run lint`, `npm run typecheck`, `npm run test:unit` 16 files / 94 tests, `npx next build --webpack`).
- Not run (prerequisite missing): `npm run test:integration` awaits `.env.local` population, hosted migration application, and `npm run seed` after owner confirmation.

## Spec Change Log

## Review Triage Log

| ID | Source | Location | Summary | Verdict | Disposition |
| --- | --- | --- | --- | --- | --- |
| ECH-1 | edge-case-hunter | `supabase/seed/canonical-content.ts:787-792` | Missing/non-array `topicModules`, `practiceItems`, or `answerKeys` throws `TypeError` before validation message | low | patch |
| ECH-2 | edge-case-hunter | `supabase/seed/canonical-content.ts:777-781` | Invalid date string in `archived_at` passes TS check and fails PG `timestamptz` cast | low | patch |
| ECH-3 | edge-case-hunter | `supabase/seed/canonical-content.ts:805-807` | Non-string `topicModule.description` passes TS check and violates SQL `NOT NULL` | low | patch |
| ECH-4 / BH-1.3 | edge-case-hunter, blind-hunter | `supabase/seed/canonical-content.ts:884-893` | Null/non-object element in MCQ `options` throws `TypeError` reading `option.id` | medium | patch |
| ECH-5 / BH-1.2a | edge-case-hunter, blind-hunter | `supabase/seed/canonical-content.ts:877-894` | Non-MCQ item with non-null non-array `options` violates SQL `practice_items_non_mcq_options_check` | medium | patch |
| ECH-6 / BH-1.2b | edge-case-hunter, blind-hunter | `supabase/seed/canonical-content.ts:896-925` | Non-diagnostic item with `diagnostic_order` <= 0 or fractional violates SQL `diagnostic_order >= 1` | medium | patch |
| BH-1.4 | blind-hunter | `supabase/seed/canonical-content.ts:897-926` | Archived diagnostic items reserve `diagnostic_order` in validator, blocking archived replacement vs SQL partial index | low | patch |
| ECH-7 / BH-1.1 | edge-case-hunter, blind-hunter | `supabase/seed/canonical-content.ts:965-976` | Blank string in secondary answer-key payload field passes TS check and fails SQL `btrim(...) > 0` | medium | patch |
| ECH-8 | edge-case-hunter | `supabase/seed/canonical-content.ts:978-992` | Non-MCQ answer key omitting `reference_solution` or setting `correct_option_id` passes TS check | medium | patch |
| ECH-9 / BH-4a | edge-case-hunter, blind-hunter | `supabase/seed/canonical-content.ts:1063-1087` | Multi-table seed upserts run sequentially without a single DB transaction | low | defer |
| ECH-10 / BH-4b | edge-case-hunter, blind-hunter | `supabase/seed/canonical-content.ts:1079-1081` | `practice_item_answer_keys` upserts on `id` despite secondary `UNIQUE(practice_item_id)` | low | patch |
| ECH-11 | edge-case-hunter | `supabase/migrations/20261215000001_content_taxonomy.sql:100-102` | `practice_items_diagnostic_order_idx` is non-unique, permitting duplicate `diagnostic_order` on direct inserts | medium | patch |
| ECH-12 | edge-case-hunter | `src/modules/practice/queries.ts:63-78` | Concurrent topic publish between `listTopicModules()` and `practice_items` query filters out newly published topic items | low | defer |
| ECH-13 / BH-5c | edge-case-hunter, blind-hunter | `tests/integration/content-taxonomy.test.ts:33-62` | `afterAll` calls `getPool()` unconditionally even when `pool` is null / `SUPABASE_DB_URL` is missing | medium | patch |
| BH-2 | blind-hunter | `package.json:15,52` | `engines.node` (`>=22`) permits Node `<22.18.0` where unflagged `.ts` seed execution fails | medium | patch |
| BH-3 | blind-hunter | `supabase/migrations/20261215000001_content_taxonomy.sql:52-56,115-129` | RLS `SELECT` policies omit `email_confirmed_at is not null` DB-layer check enforced by `requireStudent()` | low | defer |
| BH-5a | blind-hunter | `src/modules/practice/queries.ts:58-63` | `listDiagnosticPracticeItems` calls `requireStudent()` before `listTopicModules()` (which also calls `requireStudent()`) | false | drop |
| BH-5b | blind-hunter | `src/modules/roadmap/queries.ts:90`, `src/modules/practice/queries.ts:103` | Tie-break sort uses locale-sensitive `localeCompare` instead of ASCII/C order matching Postgres | low | patch |
| VG-1 | verification-gap | `supabase/seed/run.ts`, `supabase/seed/canonical-content.ts:1037-1061` | Seed CLI entrypoint (`node supabase/seed/run.ts`) and `createSeedAdminClient()` are unexecuted by any test | medium | patch |
| VG-2 | verification-gap | `tests/integration/content-taxonomy.test.ts:191-208` | Real `listTopicModules()` and `listDiagnosticPracticeItems()` queries are not exercised against live PostgREST | medium | patch |
| VG-3 | verification-gap | `tests/unit/practice-queries.test.ts` | Failure propagation when `listTopicModules()` fails in `listDiagnosticPracticeItems()` has no unit test | medium | patch |

## Design Notes

- Putting `topic_modules` queries in `src/modules/roadmap/` and `practice_items` queries in `src/modules/practice/` matches `AD-1` so Stories 1.2, 2.1, and 3.1 consume stable module services.
- Running `npm run seed` on Node 24 (`@supabase/supabase-js`) avoids `"server-only"` CLI errors while integration tests invoke the same `seedCanonicalContent()`.

## Verification

**Prerequisite:** `.env.local` filled, `000001`–`000003` migrations applied, and `npm run seed` run only after owner confirmation; else report `test:integration` as not run.

**Commands:**
- `npm run lint && npm run typecheck && npx next build --webpack` -- 0 errors
- `npm run test:unit` -- all unit tests pass
- `npm run test:integration` -- live taxonomy, seed idempotency, and RLS/answer-key isolation tests pass
