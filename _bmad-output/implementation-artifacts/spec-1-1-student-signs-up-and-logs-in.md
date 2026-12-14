---
title: 'Story 1.1: Student signs up and logs in via Supabase Auth'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: '668eb6a61a6ad284a5e1f4a53c034f45c58ae4d2'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/1-1-student-signs-up-and-logs-in-via-supabase-auth.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** PrepFlow has no application yet. Students cannot create an account or log in, and later epics have no auth, data isolation or app shell to build on.

**Approach:** Scaffold the Next.js app and build email and Google auth on Supabase, a protected placeholder workspace, and a `students` table isolated by row-level security. The story file in `context` is binding: every requirement and every row of its Verification table. This spec adds only what the story leaves open.

## Boundaries & Constraints

**Always:**
- Take copy from EXPERIENCE.md and tokens from DESIGN.md. Build UI only from shadcn components and theme classes, in light and dark.
- `proxy.ts` refreshes the session and redirects. It is not the authorization boundary: protected pages and server actions re-check the user and email confirmation against the Auth server.
- Accept `next` only as a same-origin relative path; otherwise use `/workspace`.
- Never reveal whether an email is registered. Never show raw error codes.
- Decision (user, 2026-12-14): edit installed sizes in `button.tsx` (`default` 40px, `lg` 44px, matching icon sizes) and `input.tsx` (40px, 16px text), and list both in DESIGN.md as allowed edits.
- Decision (user, 2026-12-14): test against the hosted Supabase project; no local Supabase.
- Ask the user before applying the migration to the hosted project. Tests create only tagged test accounts and delete only those.
- Decision (user, 2026-12-14): keep this as one spec.

**Never:**
- Goal or diagnostic screens, audit log, telemetry, account deletion, nav items other than Today.
- Service-role key in app code paths of this story, or in any `NEXT_PUBLIC_` variable. Test helpers may use it.
- Other changes to the hosted project (dashboard settings are person steps), deploys, or pushes.

## I/O & Edge-Case Matrix

Cases beyond the story's Verification table:

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Hostile return path | `next=https://evil.com`, `//evil.com`, `/\evil.com` | Lands on `/workspace` | Ignored silently |
| Missing Student row | Confirmed user, no `students` row | Row is created; workspace opens | Greeting "Welcome." if no name is known |
| Google gives no given name | Only a full name | First word of the full name is stored | Empty name allowed |
| Plain vs ended session | No auth cookie / cookie that no longer works | No message / session-ended message | `next` kept in both |
| Email rate limit | Supabase refuses to send another email | "Too many tries. Wait a minute and try again." inline | No success toast |
| Auth unreachable | Network or 5xx failure | "Something went wrong on our side. Try again." inline | Form values kept, except password |
| Logged-in visit | Open `/login` or `/signup` with a session | Redirect to `/workspace` | N/A |

</frozen-after-approval>

## Code Map

No application code exists; the repo holds only planning docs and BMad. Do not touch `_bmad/`, `.claude/skills/` or planning docs, except the approved DESIGN.md edit.

- `ARCHITECTURE-SPINE.md` (AD-1, 2, 8, 12, 14; Structural seed) -- folder layout, pinned versions, result envelope.
- `DESIGN.md#colors` -- theme CSS to paste into `globals.css`.
- shadcn style `new-york` (registry `new-york-v4`) -- matches DESIGN.md's Card edit. Registry files import `cn` from the `cn` npm package, which shadcn publishes.
- `@supabase/ssr` 0.12.7 -- `setAll(cookies, headers)`: apply the headers too, so authenticated responses are not cached.
- `node_modules/next/dist/docs/` -- Next 16.5 docs matching the installed version.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, configs, `.gitignore`, `.env.example` -- scaffold Next 16.5.0 at the repo root with npm, exact versions -- scaffold elsewhere and copy in, since the root is not empty.
- [x] `.mcp.json`, `components.json`, `src/components/ui/*` -- configure the shadcn MCP and install the auth and shell inventory through it; apply the approved Card, Button and Input edits.
- [x] `DESIGN.md` -- list the Button and Input size edits as allowed and correct the "as installed" wording.
- [x] `src/app/globals.css`, `src/app/layout.tsx` -- theme, fonts, `next-themes`, toaster.
- [x] `supabase/templates/confirmation.html` -- template the person pastes into the dashboard; the link carries `token_hash` to `/auth/confirm`, so it works on any device.
- [x] `supabase/migrations/*_students.sql` -- `students` (id references `auth.users` with cascade, `display_name`, `status`, timestamps), RLS with own-row SELECT only, signup trigger, `ensure_student()` SECURITY DEFINER function keyed on `auth.uid()`.
- [x] `src/lib/supabase/{client,server,proxy,admin}.ts`, `src/proxy.ts`, `eslint.config.mjs` -- session helpers, route guard, restricted-import rule for `admin.ts`.
- [x] `src/modules/onboarding/*` -- validation, safe `next`, auth error mapping, `requireStudent()`, auth server actions.
- [x] `src/app/(auth)/*`, `src/app/auth/{confirm,callback}/route.ts`, `src/components/auth/*` -- login, signup and check-email screens and callbacks.
- [x] `src/app/(app)/*`, `src/app/page.tsx`, `src/app/not-found.tsx`, `src/components/shell/*` -- shell, account menu, placeholder workspace, root redirect.
- [x] `tests/unit/*`, `tests/integration/*`, `tests/e2e/*` -- cover the matrix above and every automatable row of the story's table. Confirmation links come from the admin `generateLink` API; UI signups use plus-addresses of an inbox set in `E2E_INBOX`, so no mail goes to invented addresses. The RLS catalog check and the unverified-guard test connect with a test-only `SUPABASE_DB_URL`.
- [x] `README.md` -- setup and person steps, including two the story omits: the hosted confirmation email template and the redirect URL allow-list.

**Acceptance Criteria:**
- Given a fresh checkout, the README and a configured Supabase project, when a developer follows the steps, then the app runs and the test commands pass.
- Given any screen at 375, 800 and 1280px in light and dark, when it is viewed, then it follows the EXPERIENCE.md breakpoints and every control works by keyboard with visible focus.
- Given a file outside the approved list imports `admin.ts`, when lint runs, then it fails.

## Implementation Notes

### Implementation Summary, 2026-12-14

All tasks under `## Tasks & Acceptance` are implemented:
- **Verified locally:** `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit` (9 files, 52 tests passing), and `npx next build --webpack` (exit 0). Default `npm run build` (Turbopack) fails in this proxy environment when fetching Google Fonts because Turbopack's Rust HTTP client does not trust `NODE_EXTRA_CA_CERTS`.
- **Not run (prerequisite missing):** `npm run test:integration` and `npm run test:e2e` were not run because `.env.local` values are empty and `supabase/migrations/20261214000001_students.sql` has not been applied to the hosted Supabase project (project owner confirmation required first).

## Spec Change Log

## Review Triage Log

| Source | Location | Verdict | Evidence & Routing |
|---|---|---|---|
| blind-hunter, edge-case-hunter, verification-gap | `src/app/auth/callback/route.ts:59-67` | medium | Verified: unconfirmed-user `signOut()` redirect omits `pendingCookies` and `pendingHeaders`, risking leftover cookies/missing cache headers. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/lib/supabase/proxy.ts:99-137` | high | Verified: `getUser()` 5xx/network errors set `user = null` and delete live session cookies with `reason=session_ended`. Route: `patch`. |
| blind-hunter | `src/lib/supabase/proxy.ts:69-71` | low | Verified: missing env vars skip proxy redirect, though `server.ts` fails closed on `NEXT_PUBLIC_SUPABASE_URL!`. Rejected (`low`, dev misconfig caught at server boundary). |
| blind-hunter | `src/lib/supabase/proxy.ts:139-149`, `src/modules/onboarding/require-student.ts:112-125` | medium | Verified: unconfirmed sessions are redirected without clearing `sb-*-auth-token` cookies. Route: `patch`. |
| blind-hunter | `src/modules/onboarding/validation.ts:7-38` | high | Verified: `getSafeNextPath` accepts `/login` and `/signup`, causing a redirect loop for confirmed users at `/login?next=/login`. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/components/auth/auth-card.tsx:96-98`, `src/app/(auth)/{login,signup}/page.tsx` | medium | Verified: shared `AuthCard` lacks `key={mode}` and ignores `initialError`/`initialEmail` updates while mounted. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/components/auth/auth-card.tsx:253-270,303-379` | high | Verified: `handleResend` and `handleSubmit` lack `try/catch` around Server Action awaits, dropping `SERVICE_UNAVAILABLE` inline feedback and password clearing. Route: `patch`. |
| blind-hunter | `src/components/auth/auth-card.tsx:189-197` | false | Refuted: `"You're offline. We'll retry when you're back."` shown once is verbatim `EXPERIENCE.md#state-patterns` copy. |
| blind-hunter | `src/components/auth/auth-card.tsx:383-399` | low | Verified: `<Tabs onValueChange>` + `<Link>` fires redundant push and omits `<TabsContent>` targets for `aria-controls`; trivial WCAG cleanup. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/modules/onboarding/actions.ts:127-166`, `src/components/auth/check-email-card.tsx:27` | medium | Verified: `next` is dropped between signup, `/check-email`, and "Back to log in" (note: `confirmation.html` intentionally uses `{{ .SiteURL }}/auth/confirm`). Route: `patch`. |
| blind-hunter | `src/app/(app)/layout.tsx`, `src/app/(app)/error.tsx`, `src/modules/onboarding/require-student.ts` | medium | Verified: `(app)/layout.tsx` `SERVICE_UNAVAILABLE` throw is uncaught by `(app)/error.tsx` without root `error.tsx`; `AppError` lacks `router.refresh()`; `requireStudent` not wrapped in `React.cache()`; hardcoded `Today` is in-scope for 1.1 only. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/modules/onboarding/actions.ts:19-27` | medium | Verified: `getRequestOrigin()` accepts `"null"` origin and unsplit comma-separated forwarded headers. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/modules/onboarding/errors.ts:90-126` | high | Verified: 5xx errors mentioning `"password"` match `weak_password` first; missing `.status` triggers `status === 0`; non-rate-limit 4xx in `resend` hits `SERVICE_UNAVAILABLE` instead of `{ ok: true }` masking. Route: `patch`. |
| blind-hunter, edge-case-hunter | `src/app/auth/confirm/route.ts:6,28,63-73`, `src/app/auth/callback/route.ts:53-70` | medium | Verified: `verifyOtp`/`exchangeCodeForSession`/`ensure_student` network rejections throw 500; `confirm` doesn't check `email_confirmed_at` or scope OTP types; `ensure_student` errors ignored. Route: `patch`. |
| blind-hunter | `supabase/migrations/20261214000001_students.sql:46-135` | low | Verified: name extraction duplicated between trigger and `ensure_student()` without 80-char clamp; migration not yet applied. Route: `patch`. |
| edge-case-hunter | `src/modules/onboarding/require-student.ts:22-33` | high | Verified: `getUser()` returning a 5xx or `AuthRetryableFetchError` object without throwing is mapped to `UNAUTHORIZED` instead of `SERVICE_UNAVAILABLE`. Route: `patch`. |
| edge-case-hunter | `src/components/auth/auth-card.tsx:247-263,372-374` | medium | Verified: `handleResend` setting `RATE_LIMITED`/`SERVICE_UNAVAILABLE`/`OFFLINE` flips `canResend` false and hides the Resend button. Route: `patch`. |
| edge-case-hunter | `src/components/shell/account-menu.tsx:132-134` | medium | Verified: `signOutAction()` inside `startTransition` has no `try/catch` for network failures reaching the action. Route: `patch`. |
| edge-case-hunter | `src/lib/supabase/proxy.ts:15` | low | Verified: confirmed user on `/check-email` is not redirected; spec matrix specifies logged-in redirect for `/login` and `/signup`. Rejected (`low`). |
| edge-case-hunter | `tests/helpers/supabase-admin.ts:91-95` | low | Verified: `deleteTaggedTestUserByEmail` reads only page 1 of `listUsers`. Route: `patch`. |
| edge-case-hunter | `tests/e2e/auth.spec.ts:183-190` | medium | Verified: expired-session cookie hardcodes `domain: "127.0.0.1"` instead of `PLAYWRIGHT_BASE_URL` hostname. Route: `patch`. |
| verification-gap | `src/app/auth/callback/route.ts`, `src/components/auth/auth-card.tsx`, `src/app/(auth)/login/page.tsx` | medium | Pre-verified gap: Google OAuth callback route and Google sign-in error UI have no automated tests. Route: `patch`. |
| verification-gap | `src/modules/onboarding/actions.ts` | medium | Pre-verified gap: Auth server actions lack unit tests for validation, unconfirmed-session guard, resend masking, and catch paths. Route: `patch`. |
| verification-gap | `supabase/migrations/20261214000001_students.sql`, `src/app/auth/confirm/route.ts`, `tests/` | medium | Pre-verified gap: `auth/confirm` route and `anon` DB denials lack unit/integration assertions; live integration/E2E await `.env.local` and hosted migration. Route: `patch` (unit/integration assertions; live execution noted in Verification). |
| verification-gap | `src/modules/onboarding/require-student.ts` | medium | Pre-verified gap: `requireStudentOrRedirect` `EMAIL_UNCONFIRMED` and `SERVICE_UNAVAILABLE` branches lack unit tests. Route: `patch`. |
| verification-gap | `src/modules/onboarding/validation.ts:81-104`, `tests/integration/students-rls.test.ts` | low | Verified: `extractDisplayName` is unused outside unit tests; SQL `given_name`/empty-metadata paths untested in integration. Route: `patch` (add SQL cases to integration test). |

## Design Notes

- With confirmation on, Supabase gives unconfirmed accounts no session, so the normal path is the login error. The unverified guard is a second layer; test it by clearing `email_confirmed_at` on a live session.
- `@google/genai` is not installed here, although the Spine's stack table mentions story 1.1. Nothing uses it before Epic 6.

## Verification

**Prerequisite:** the story's person steps are done, `.env.local` is filled and the migration is applied. Without these, only lint, typecheck, build and unit tests can run; report the rest as not run.

**Commands:**
- `npm run lint && npm run typecheck && npm run build` -- expected: no errors
- `npm test` -- expected: unit and integration tests pass, including cross-student denial and the RLS catalog check
- `npm run test:e2e` -- expected: all story scenarios pass except Google

**Manual checks (if no CLI):**
- Google login, cancel and account linking, with a real Google account.
- The confirmation email arrives in the `E2E_INBOX` inbox and its link opens the workspace.
