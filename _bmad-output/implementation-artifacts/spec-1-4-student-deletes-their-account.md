---
title: 'Story 1.4: Student deletes their account'
type: 'feature'
created: '2026-12-16'
status: 'done'
baseline_commit: 'a1cff349a1a02f61411c8c20ee1a87a2167ea09d'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Confirmed students have no way to delete their PrepFlow account, owned records, and login credentials while preserving anonymized security audit logs (`E01-REQ-08`, `AD-14`).

**Approach:** Add single-shot `resource_id` anonymization support to `audit_events`, implement a server-only account-deletion service using `createAdminClient()` (`eslint.config.mjs`-permitted `account-deletion.ts`), expose a `/settings` deletion card linked from `AccountMenu` with an `AlertDialog` (`Cancel` focused), and clear the active session on redirect to `/login?deleted=1` (`INV-3`).

## Boundaries & Constraints

**Always:**
- Enforce `requireStudent()` (authenticated + email-confirmed) and verify the target deletion identity equals the authenticated `auth.uid()` before any destructive action (`AD-2`, `INV-3`).
- Anonymize `audit_events` (`actor_student_id = NULL`, `actor_hash = 'sha256:...'`, plus `'sha256:...'` on `resource_id` where `resource_type = 'student'`) **before** calling `admin.auth.admin.deleteUser(studentId)` so `ON DELETE SET NULL` never orphans unhashed audit rows; keep retry safe if `deleteUser` fails.
- Delete the `auth.users` row via `createAdminClient().auth.admin.deleteUser(studentId)` so Postgres `ON DELETE CASCADE` removes `students`, `target_goals`, and `events` before returning confirmation (`INV-1`).
- Confine `src/lib/supabase/admin.ts` import strictly to `src/modules/onboarding/account-deletion.ts` (`eslint.config.mjs`); clear session via `supabase.auth.signOut()` and redirect to `/login?deleted=1` showing an `"Account deleted."` toast.
- Add a protected `/settings` page linked from `AccountMenu` ("Settings", `/settings` in `proxy.ts`), install `alert-dialog` via shadcn MCP, and compose deletion with a single-confirm `AlertDialog` (`Cancel` focused by default, `Button variant="destructive"`, no modal stacking, `DESIGN.md`/`EXPERIENCE.md` tokens); test against hosted Supabase only with owner confirmation before migrations.

**Never:**
- Delete or disable `audit_events` rows, expose `SUPABASE_SERVICE_ROLE_KEY`, add `E02`–`E06` tables that do not exist yet, or accept a client-supplied `studentId` to delete another user's account.
- Show deletion success if Postgres anonymization or `auth.admin.deleteUser()` fails (`INV-1`), or push/apply remote changes without approval.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Confirmed delete | Authenticated confirmed student clicks Confirm in `/settings` `AlertDialog` | Anonymizes `audit_events` (`actor_hash` + `student` `resource_id`), deletes `auth.users` (cascading `students`/`target_goals`/`events`), signs out, redirects to `/login?deleted=1` (`"Account deleted."` toast) | If `audit_events` update or `deleteUser` fails, abort, preserve session, surface `SERVICE_UNAVAILABLE` inline |
| Unauthenticated / unconfirmed | Unauth or unconfirmed user triggers deletion action/UI | Blocked by proxy / `requireStudent()` (`UNAUTHORIZED` / `EMAIL_UNCONFIRMED`) with zero DB or auth mutations | Redirects to `/login` or returns typed error |
| Audit retry safety | `audit_events` anonymized then `deleteUser` retried | `actor_student_id = NULL` rows already carry `actor_hash`; retry cleanly calls `deleteUser` without trigger failure | No duplicate updates or `42501` trigger errors |
| Cancel deletion | Student presses `Cancel` or `Esc` in `AlertDialog` | Dialog closes cleanly (`Cancel` was initially focused); account, session, and records remain untouched | No server call fired |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20261214000001_students.sql`, `20261214000002_audit_and_events.sql`, `20261216000001_target_goals_and_timezone.sql` -- cascades from `auth.users` -> `students` -> `target_goals`/`events`; `guard_audit_events_immutability()` trigger (currently blocks `resource_id` update and locks `actor_hash` once set).
- `eslint.config.mjs` -- permits `admin.ts` import in `src/modules/**/account-deletion*.ts`.
- `src/modules/onboarding/{require-student,actions,audit,errors,types,index}.ts` -- `requireStudent()`, `signOutAction()` redirect pattern, `AUTH_MESSAGES`.
- `src/components/shell/{account-menu,app-shell}.tsx`, `src/app/(app)/layout.tsx`, `src/lib/supabase/proxy.ts` -- `AccountMenu` dropdown, `AppShell` top-bar title, `PROTECTED_PREFIXES` (add `/settings` if chosen).
- `src/components/auth/auth-card.tsx` -- `signedOut=1` query-param toast handling.
- `tests/integration/audit-and-events.test.ts`, `tests/helpers/supabase-admin.ts` -- existing audit immutability and admin test helpers.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ui/alert-dialog.tsx` -- install `alert-dialog` via shadcn MCP per `DESIGN.md` -- confirmation dialog primitive.
- [x] `supabase/migrations/20261216000002_audit_anonymize_student_deletion.sql` -- update `guard_audit_events_immutability()` to allow single-shot hashing of `resource_id` when `resource_type = 'student'` alongside `actor_hash` anonymization -- DB schema.
- [x] `src/modules/onboarding/{account-deletion,actions,index}.ts` -- implement `deleteStudentAccount()` (audit anonymization + `admin.auth.admin.deleteUser()`) and `deleteAccountAction()` (`requireStudent()`, sign-out, redirect) -- domain service.
- [x] `src/app/(app)/settings/page.tsx`, `src/components/settings/delete-account-card.tsx`, `src/components/shell/{account-menu,app-shell}.tsx`, `src/app/(app)/layout.tsx`, `src/lib/supabase/proxy.ts`, `src/components/auth/auth-card.tsx`, `src/app/(auth)/login/page.tsx` -- add `/settings` page (`PROTECTED_PREFIXES` + dynamic top-bar title `"Settings"`), `AccountMenu` link, `AlertDialog` (`Cancel` focused), and `/login?deleted=1` `"Account deleted."` toast -- UI surface.
- [x] `tests/unit/*.test.ts*`, `tests/integration/account-deletion.test.ts`, `tests/e2e/account-deletion.spec.ts` -- test anonymization ordering, `auth.users` + cascade deletion, login refusal after deletion, retry safety, and dialog UX -- verification.

**Acceptance Criteria:**
- Given a confirmed student with owned rows (`students`, `target_goals`, `events`) and `audit_events` (`actor_student_id` and `resource_id`), when deletion completes, then service-role queries find zero owned rows, `audit_events` holds only `'sha256:...'` hashes, and logging in with those credentials fails.
- Given an unauthenticated request or a `deleteUser` failure, when deletion runs, then no account is left half-deleted with false success, and errors surface cleanly without ending a failed deletion silently.

## Implementation Notes

### Implementation Summary, 2026-12-16

- Implemented `supabase/migrations/20261216000002_audit_anonymize_student_deletion.sql` (single-shot `sha256` anonymization on `audit_events.resource_id` for `resource_type = 'student'` + partial index), `src/modules/onboarding/account-deletion.ts` + `deleteAccountAction()` (`scope: "local"` sign-out + `/login?deleted=1`), installed `src/components/ui/alert-dialog.tsx`, added `/settings` + `DeleteAccountCard` + `AccountMenu` link + `/login?deleted=1` `"Account deleted."` toast, and added unit/integration/E2E tests.
- Post-review patches fixed `signOut({ scope: "local" })`, case-insensitive wildcard-escaped `resource_id` anonymization, `404`/`user_not_found` idempotency, `useTransition` lock ref in `DeleteAccountCard`, `AuthCard` `sessionStorage` + input clear, and test coverage.
- Verified locally: `npm run lint`, `npm run typecheck`, `npm run test:unit` (22 files, 133 tests), and `npx next build --webpack` passed; `npm run test:integration` and `npm run test:e2e` await `.env.local` and hosted migration confirmation.

## Spec Change Log

## Review Triage Log

| ID | Source | Location | Summary | Verdict | Disposition |
|---|---|---|---|---|---|
| ECH-1 / BH-7 | edge-case-hunter, blind-hunter | `src/modules/onboarding/actions.ts:365-373` | Global `signOut()` always fails after `deleteUser` and skips local cookie cleanup if `signOut()` throws | high | patch |
| ECH-2 / BH-2 | edge-case-hunter, blind-hunter | `src/modules/onboarding/account-deletion.ts:104-110` | Case-sensitive `.eq("resource_id", ...)` skips mixed/uppercase UUID rows in `audit_events` | medium | patch |
| ECH-3 | edge-case-hunter | `src/modules/onboarding/account-deletion.ts:88-129` | Concurrent `audit_events` insert between anonymization and `deleteUser()` could leave unhashed `ON DELETE SET NULL` row | low | defer |
| ECH-4 | edge-case-hunter | `src/modules/onboarding/account-deletion.ts:120-129` | Concurrent second deletion gets `404` from `deleteUser()` and surfaces `SERVICE_UNAVAILABLE` instead of idempotent success | low | patch |
| ECH-5 / BH-4 | edge-case-hunter, blind-hunter | `src/components/settings/delete-account-card.tsx:67-76,157-163` | Async `onClick` outside `startTransition` risks unhandled `NEXT_REDIRECT` rejection and stuck `isPending` on non-redirect return | medium | patch |
| BH-1 | blind-hunter | `tests/unit/account-deletion.test.ts:1735-1795` | Non-once `mockFrom.mockImplementation` leaks into the next test, preventing `mockDeleteUser` failure/throw tests from calling `deleteUser` | high | patch |
| BH-3 | blind-hunter | `supabase/migrations/20261216000002_audit_anonymize_student_deletion.sql` | Missing partial index on `audit_events (resource_id) where resource_type = 'student'` causes seq scan on deletion | low | patch |
| BH-5a | blind-hunter | `src/components/settings/delete-account-card.tsx:269-278` | Offline toast `"You're offline. We'll retry when you're back."` once matches `EXPERIENCE.md#state-patterns` L99 verbatim | false | drop |
| BH-5b | blind-hunter | `src/components/settings/delete-account-card.tsx:354-356` | Opening the dialog immediately clears `serverError` before user retries or cancels | low | patch |
| BH-6 | blind-hunter | `src/components/auth/auth-card.tsx:85-92,144-155` | Clearing `sessionStorage` on `/login?deleted=1` does not notify `useSyncExternalStore` or reset `email` input state while mounted | medium | patch |
| BH-8 | blind-hunter | `src/app/(app)/layout.tsx:10`, `src/app/(app)/settings/page.tsx:12` | `AppLayout` guards `/workspace` before `SettingsPage` if `proxy.ts` is ever bypassed; `proxy.ts` already enforces `/login?next=%2Fsettings` | low | defer |
| BH-9 | blind-hunter | `src/components/settings/delete-account-card.tsx:294-301` | `UNAUTHORIZED` / `EMAIL_UNCONFIRMED` response shows static text without refreshing route to trigger `/login?next=%2Fsettings` redirect | low | patch |
| BH-10 | blind-hunter | `tests/integration/account-deletion.test.ts:1404-1426` | Pre-anonymizing `userA` bypassed testing `deleteStudentAccount()`'s own live `audit_events` anonymization and omitted `userB` peer-retention check | medium | patch |
| BH-11 / VG-1 / VG-2 | blind-hunter, verification-gap | `tests/unit/{delete-account-card,account-menu-shell}.test.tsx` | Pre-verified: untested pending lock / double-submit / Escape guard, repeat offline toast, and `AccountMenu` mobile drawer dismissal | medium | patch |
| BH-12 | blind-hunter | `spec-1-4-*.md`, `sprint-status.yaml` | Empty triage log and `in-progress` status reflect active Step 4 before triage and Step 5 completion | false | drop |

## Verification

**Prerequisite:** `.env.local` populated and migrations `20261214000001`–`20261216000002` applied after owner confirmation; else report `test:integration` and `test:e2e` as not run.

**Commands:**
- `npm run lint && npm run typecheck && npx next build --webpack` -- expected: 0 errors
- `npm run test:unit` -- expected: all unit tests pass
- `npm run test:integration` -- expected: zero owned rows, `audit_events` hash retention, and post-delete auth rejection pass
- `npm run test:e2e` -- expected: confirmation dialog (`Cancel` default), deletion, and session end pass
