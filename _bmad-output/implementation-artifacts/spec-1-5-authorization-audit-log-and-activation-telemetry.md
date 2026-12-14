---
title: 'Story 1.5: Authorization audit log and activation telemetry'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: '914eb4417e2fab7ee3d455f4053f0c90ef3f60c4'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 1.1 RLS silently denies cross-student queries without recording an audit trail (`INV-3`), and PrepFlow lacks activation telemetry (`OKR-2`, `E01-REQ-06`).

**Approach:** Add `audit_events` and `events` tables with `SECURITY DEFINER` `log_event()`, plus server-only audit/telemetry helpers in `src/modules/onboarding/` wired for `student_created`, `onboarding_started`, and `authz_denied`.

## Boundaries & Constraints

**Always:**
- Enable RLS on `audit_events` and `events` with zero `anon`/`authenticated` access.
- Confine `src/lib/supabase/admin.ts` imports to `src/modules/onboarding/audit.ts`; telemetry uses the SSR client via `supabase.rpc("log_event", ...)`.
- Keep `audit_events` append-only without `ON DELETE CASCADE` from `students` (nullable `actor_student_id` + `actor_hash` for Story 1.4).
- Reject PII keys (`name`, `email`, `first_name`, `display_name`, `full_name`) in `events.props` and enforce the 11 `AD-11` event names in TS and SQL.
- Cross-student read-by-id returns `{ ok: false, error: { code: "FORBIDDEN", message: "We couldn't find that page." } }`.
- Test against hosted Supabase only; ask before applying the migration, and clean up only tagged test users.

**Never:**
- Goal, diagnostic, or account-deletion UI/tables (Stories `1.2`–`1.4`).
- `NEXT_PUBLIC_` exposure of `SUPABASE_SERVICE_ROLE_KEY`, pushes, or unapproved hosted dashboard changes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Cross-student read | Student A calls `getStudentById(B.id)` | Returns `FORBIDDEN` with no data; inserts `authz_denied` row | If audit write fails, log error and still return `FORBIDDEN` |
| Own-student read | Student A calls `getStudentById(A.id)` | Returns `{ ok: true, data: student }`; zero audit rows | Missing row heals via `ensure_student()` |
| New signup event | User inserted in `auth.users` or `ensure_student()` | Exactly one `student_created` row in `events` | Duplicate calls are no-op (`on conflict do nothing`) |
| Onboarding started | Confirmed `onboarding` student loads `/workspace` | At most one `onboarding_started` row stamped with `auth.uid()` | Telemetry errors log server-side; `/workspace` still renders |
| PII or bad event | `props` has PII key or unknown `name` | Rejected by TS check and SQL constraint/exception (`22023`) | No row written |
| Direct DB / unauth | `anon` or `authenticated` reads/writes either table, or calls `log_event` unauthenticated | Denied by Postgres RLS/grants (`42501` for unauth `log_event`) | Zero rows returned or mutated |
| Audit immutability | `DELETE` or non-anonymization `UPDATE` on `audit_events` | Rejected by trigger | Row unchanged |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20261214000001_students.sql` -- `students`, `handle_new_auth_user()`, `ensure_student()` (replace via `CREATE OR REPLACE` for `student_created`).
- `eslint.config.mjs` -- permits `admin.ts` import in `src/modules/**/audit*.ts`.
- `src/lib/supabase/{admin,server}.ts`, `src/modules/onboarding/require-student.ts` -- clients and `requireStudent()`.
- `src/modules/onboarding/{types,errors,index}.ts` -- `ActionResult<T>` and barrel exports.
- `src/app/(app)/workspace/page.tsx` -- calls `requireStudentOrRedirect("/workspace")`.
- `tests/integration/students-rls.test.ts` -- `pg_tables.rowsecurity = true` check across `public`.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261214000002_audit_and_events.sql` -- add `audit_events` (append-only trigger, nullable `actor_student_id`, `actor_hash`), `events` (`student_id` cascade, `CHECK` constraints for names and no-PII `props`, unique index on `student_created`/`onboarding_started`), `log_event(text, jsonb)`, RLS/revokes, and `student_created` emission in `handle_new_auth_user()` + `ensure_student()`.
- [x] `src/modules/onboarding/{types,errors}.ts` -- add `FORBIDDEN` copy and `TelemetryEventName` / `AuditResourceType` types.
- [x] `src/modules/onboarding/audit.ts` -- server-only `recordAuthzDenied()` and `assertStudentOwnership()` using `createAdminClient()`.
- [x] `src/modules/onboarding/telemetry.ts` -- server-only `logTelemetryEvent()` validating name/PII keys before `supabase.rpc("log_event", ...)`.
- [x] `src/modules/onboarding/{student-queries,index}.ts` -- add `getStudentById()` (`requireStudent()` + `assertStudentOwnership()`) and barrel exports.
- [x] `src/app/(app)/workspace/page.tsx` -- emit `onboarding_started` when `student.status === "onboarding"`.
- [x] `tests/unit/{audit,telemetry,student-queries,workspace-page}.test.ts*` -- cover every I/O Matrix row with mocked clients.
- [x] `tests/integration/audit-and-events.test.ts` -- verify live RLS, `authz_denied`, `student_created`/`onboarding_started` idempotency, PII rejection, and immutability.

**Acceptance Criteria:**
- Given Students A and B, when A calls `getStudentById(B.id)`, then zero data returns, `FORBIDDEN` returns, and one `authz_denied` row is written.
- Given a new signup and `/workspace` visit, when inspected via service-role/DB, then `events` has one `student_created` and one `onboarding_started` row, and `anon`/`authenticated` can read neither table.
- Given `telemetry.ts` or any non-audit file imports `admin.ts`, when `npm run lint` runs, then it fails.

## Implementation Notes

### Implementation Summary, 2026-12-14

- Implemented `supabase/migrations/20261214000002_audit_and_events.sql`, `audit.ts`, `telemetry.ts`, `student-queries.ts`, `/workspace` `onboarding_started` telemetry, unit tests, and live integration test suite.
- Verified locally: `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit` (13 files, 77 tests passing), and `npx next build --webpack` (0 errors).
- Not run (prerequisite missing): `npm run test:integration` awaits `.env.local` population and hosted migration confirmation from the project owner.

## Spec Change Log

## Review Triage Log

| Source | Location | Verdict | Evidence & Routing |
|---|---|---|---|
| blind-hunter | `src/modules/onboarding/index.ts:1-38` | low | Verified: server-only submodules are re-exported in `index.ts`; no client component imports `@/modules/onboarding` (they import submodules), and spec tasks assign barrel exports to `index.ts`. Rejected (`low`). |
| blind-hunter, edge-case-hunter | `supabase/migrations/20261214000002_audit_and_events.sql:161-177` | high | Verified: `log_event()` checks `auth.uid() is not null` without checking `auth.users.email_confirmed_at is not null`, letting an unconfirmed JWT consume `onboarding_started`. Route: `patch`. |
| blind-hunter, edge-case-hunter | `supabase/migrations/20261214000002_audit_and_events.sql:208-217` | medium | Verified: `log_event()` inserts into `events` (`FK -> students`) without calling `ensure_student()`, causing `23503` if the `students` row is missing. Route: `patch`. |
| blind-hunter | `src/app/(app)/workspace/page.tsx:15-21`, `tests/unit/workspace-page.test.tsx:67-89` | low | Verified: `onboarding_started` check on `status === "onboarding"` is intentional for 1.5, but `WorkspacePage` ignores `{ ok: false }` return from `logTelemetryEvent`. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/modules/onboarding/audit.ts:28-30,65-77`, `src/modules/onboarding/student-queries.ts:18` | high | Verified: `actorId === ownerId` is case-sensitive on UUIDs (false `FORBIDDEN` + self-audit), `.trim()` throws `TypeError` on non-strings, and empty `resourceId` skips `recordAuthzDenied`. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/modules/onboarding/telemetry.ts:12-68`, `supabase/migrations/20261214000002_audit_and_events.sql:82-120` | medium | Verified: PII check omits `given_name`, `last_name`, `family_name`, `phone`, `user_email`, and separator variants; `telemetry.ts` skips `toJSON`, non-JSON primitives (`bigint`/fn/symbol), and depth bounds. Route: `patch`. |
| blind-hunter | `supabase/migrations/20261214000002_audit_and_events.sql:82` | low | Verified: `jsonb_has_pii_keys` is an `IMMUTABLE` pure function with no DB access. Rejected (`low`). |
| blind-hunter | `supabase/migrations/20261214000002_audit_and_events.sql:4-13` | low | Verified: `audit_events.metadata` lacks `not jsonb_has_pii_keys(metadata)` and `event_type` allowlist check; `resource_id` hashing on deletion belongs to Story 1.4. Route: `patch` (metadata PII + `event_type` check). |
| blind-hunter | `tests/unit/student-queries.test.ts:154-169` | low | Verified: `EMAIL_UNCONFIRMED`, `SERVICE_UNAVAILABLE`, and non-string/uppercase UUID cases lack unit tests. Route: `patch`. |
| blind-hunter | `tests/integration/audit-and-events.test.ts:103-112` | low | Verified: `clientA` only tests `select`/`insert` (missing `update`/`delete`) and unconfirmed `log_event` `42501`; retained anonymized `audit_events` row is expected from append-only immutability. Route: `patch` (missing assertions). |
| blind-hunter | `_bmad-output/implementation-artifacts/sprint-status.yaml`, `epic-1-context.md` | false | Refuted for `sprint-status.yaml` (standard step-03/step-04 transition); `epic-1-context.md` dropped `AD-13` attempt-timezone and Story 1.2 initial-score note routed to `defer`. |
| verification-gap | `src/app/(app)/workspace/page.tsx`, `tests/e2e/auth.spec.ts` | medium | Pre-verified gap: `WorkspacePage` -> `logTelemetryEvent("onboarding_started")` persistence is unverified end-to-end. Route: `patch` (assert `public.events` in `tests/e2e/auth.spec.ts`). |
| verification-gap | `supabase/migrations/20261214000002_audit_and_events.sql:146-148,208-217`, `tests/integration/audit-and-events.test.ts` | medium | Pre-verified gap: repeatable `log_event()` `else` branch and partial unique index scope are untested. Route: `patch`. |
| verification-gap | `supabase/migrations/20261214000002_audit_and_events.sql:7`, `tests/integration/audit-and-events.test.ts:283-312` | medium | Pre-verified gap: `audit_events` `ON DELETE SET NULL` is masked because `actor_student_id` is cleared to `null` before `deleteTaggedTestUsers`. Route: `patch`. |

## Design Notes

- Nullable `actor_student_id` + `actor_hash` lets Story 1.4 anonymize `audit_events` while a trigger blocks deletes and edits to non-anonymization columns.
- Emitting `student_created` in `handle_new_auth_user()` and `ensure_student()` keeps 1:1 parity with `students` rows; `log_event()` stamps `auth.uid()` for runtime events.

## Verification

**Prerequisite:** `.env.local` filled and `000001`/`000002` migrations applied after owner confirmation; else report `test:integration` as not run.

**Commands:**
- `npm run lint && npm run typecheck && npx next build --webpack` -- 0 errors
- `npm run test:unit` -- all unit tests pass
- `npm run test:integration` -- live RLS, audit, and telemetry tests pass
