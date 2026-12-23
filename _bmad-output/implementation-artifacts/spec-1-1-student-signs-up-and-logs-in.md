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

### Review Findings (Group A: Core Auth, DB, Proxy, Actions & Callbacks — 2026-12-22)

- [x] [patch] Handle `signOut()` errors and failures cleanly in `signOutAction` (`src/modules/onboarding/actions.ts`) instead of unconditionally redirecting to `/login?signedOut=1`.
- [x] [patch] Preserve Supabase's non-empty `weak_password` policy message in `mapAuthError` (`src/modules/onboarding/errors.ts`) for `signup` per `EXPERIENCE.md`, falling back to `AUTH_MESSAGES.weakPasswordDefault` only when empty.
- [x] [patch] Map Auth 5xx/network failures in `/auth/confirm` (`src/app/auth/confirm/route.ts`) to `?error=service_unavailable` instead of `link_expired`.
- [x] [patch] Fail closed on protected routes in `proxy.ts` (`src/lib/supabase/proxy.ts`) when Supabase env vars are missing or `getUser()` encounters an auth service outage.
- [x] [patch] Preserve existing cookies and headers across multiple `setAll` invocations within a single request in `proxy.ts` (`src/lib/supabase/proxy.ts`).
- [x] [patch] Validate/allowlist origin resolution in `getRequestOrigin()` (`src/modules/onboarding/actions.ts`) instead of trusting arbitrary `origin`/`x-forwarded-host`/`host` headers, and fix empty `x-forwarded-host` (`??` vs `||`) fallback.
- [x] [patch] Resolve reverse-proxy public origin in `/auth/callback` and `/auth/confirm` (`src/app/auth/callback/route.ts`, `src/app/auth/confirm/route.ts`) instead of relying on bare `request.url`, and guard missing env vars inside route error handling rather than throwing uncaught 500s.
- [x] [patch] Guard `!data.user?.email_confirmed_at` in `/auth/confirm` (`src/app/auth/confirm/route.ts`), handle `signOut` errors cleanly in `/auth/callback` (`src/app/auth/callback/route.ts`) without leaking unconfirmed cookies onto error redirects, and preserve safe `next` where appropriate.
- [x] [patch] Reject trailing-slash auth routes (`/login/`, `/signup/`, `/check-email/`) and decoded control characters (`/[\u0000-\u001f\u007f]/`) in `getSafeNextPath` (`src/modules/onboarding/validation.ts`), and align trailing-slash path checks in `proxy.ts` (`src/lib/supabase/proxy.ts`).
- [x] [patch] Check `students` `SELECT` and `ensure_student` RPC errors in `loginWithEmailAction` / `signupWithEmailAction` (`src/modules/onboarding/actions.ts`), and return `SERVICE_UNAVAILABLE` if `signInWithPassword` returns null `data.user` without error.
- [x] [patch] Map HTTP 429 rate-limit errors in `requireStudent` (`src/modules/onboarding/require-student.ts`) to `SERVICE_UNAVAILABLE` instead of `UNAUTHORIZED` (`session_ended`).
- [x] [patch] Guard non-string runtime inputs in auth validators/actions before `.trim()` (`src/modules/onboarding/validation.ts`, `src/modules/onboarding/actions.ts`), enforce max bounds on email/password and disallow whitespace-only signup passwords, and clamp `extractDisplayName` to 80 chars to match SQL.
- [x] [patch] Assert `buildRedirectWithCookies` cookie (`sb-test-auth-token`) and header (`Cache-Control`, `Pragma`) propagation on proxy redirects in `tests/unit/proxy.test.ts`.
- [x] [patch] Add unit test coverage for `loginWithEmailAction` missing-student `ensure_student` self-heal in `tests/unit/actions.test.ts`.
- [x] [patch] Assert `emailRedirectTo` (`"${origin}/auth/confirm"`) passed to `mockSignUp` and `mockResend` in `tests/unit/actions.test.ts`.
- [x] [patch] Add unit test coverage for `signupWithEmailAction` server-side `VALIDATION_ERROR` and non-duplicate `signUp` errors (`weak_password`/`RATE_LIMITED`) in `tests/unit/actions.test.ts`.
- [x] [patch] Add unit test coverage for `requireStudent` `selectError` and `ensureError`/`!ensuredStudent` -> `SERVICE_UNAVAILABLE` paths in `tests/unit/require-student.test.ts`.
- [x] [defer] Fix leading tab/newline `btrim` ordering bug in `public.extract_student_display_name` (`supabase/migrations/20261214000001_students.sql:52-64`) via a forward migration (`btrim(regexp_replace(...))`) -> deferred-work.md

#### Rejected

- [false] `confirmation.html` using `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` instead of `{{ .RedirectTo }}` — intentional per prior `Review Triage Log` to support cross-device `token_hash` verification.
- [low] Missing `supabase/config.toml` wiring `confirmation.html` — Story 1.1 targets hosted Supabase and did not scope local Supabase CLI tooling.
- [false] `proxy.ts` `PROTECTED_PREFIXES` omitting `/settings` — already fixed in `HEAD` at `src/lib/supabase/proxy.ts:8`.
- [false / low] `requireStudent` not clearing unconfirmed session cookies or calling `console.error` — Server Components cannot mutate cookies (`src/lib/supabase/server.ts:21-22`), and DB failures already return structured `SERVICE_UNAVAILABLE`.
- [false / low] Adding `CHECK (char_length(display_name) <= 80)` directly to `20261214000001_students.sql` — avoids mutating an already-applied historical migration; `extract_student_display_name` already clamps to 80 and direct writes are revoked.
- [false / low] Non-null `!` env assertions in `client.ts`/`server.ts`, omitting `recovery`/`email_change` in `VALID_EMAIL_OTP_TYPES`, and cosmetic cookie-helper dedup — Story 1.1 has no reset-password/email-change flow and client/server helpers fail fast intentionally.
- [false / low] `eslint.config.mjs` `ignores: ["tests/**"]` and relative `./admin` restriction pattern — test helper exemption is intentional per rule AD-8 message.
- [false / low] `ensure_student()` missing `email_confirmed_at` guard & `(select auth.uid()) = id` — `on_auth_user_created` intentionally creates `students` rows before confirmation and `requireStudent()` enforces `email_confirmed_at`.
- [false] Missing test files in Group A diff — Story 1.1 test files live in Group C, and verified `HEAD` unit gaps are tracked individually above.
- [low] Stale unconfirmed session in `signupWithEmailAction` — confirmation-enabled `signUp` returns `session: null` and app routes block unconfirmed sessions.

### Review Findings (Group B: Auth/App UI, Shell & Scaffold — 2026-12-22)

- [x] [patch] Fix nested `<main>` landmarks and `<header>` inside `<main>` by rendering `SidebarInset` (`src/components/ui/sidebar.tsx:307-318`) as a `<div>` so `AppShell`'s `<main>` (`src/components/shell/app-shell.tsx:122`) is the sole main landmark.
- [x] [patch] Close mobile sidebar `Sheet` drawer (`setOpenMobile(false)`) on all `AppSidebar` navigation `<Link>` clicks (`src/components/shell/app-sidebar.tsx:39-106`).
- [x] [patch] Enforce `>= 40px` touch targets on mobile `<SidebarTrigger>` (`src/components/shell/app-shell.tsx:26`), `AuthCard` password toggle (`src/components/auth/auth-card.tsx:591`), and collapsed icon-rail items (`src/components/ui/sidebar.tsx:477`).
- [x] [patch] Update light-mode `outline` button variant (`src/components/ui/button.tsx:15`) to use `border-input` (3.7:1) and `bg-card` without `shadow-xs` per `DESIGN.md`.
- [x] [patch] Fix `RouteHeading` (`src/components/a11y/route-heading.tsx:16-30`) focus management across persistent-layout client route transitions without hijacking initial full-page load focus unnecessarily.
- [x] [patch] Fix `AuthCard` `Tabs` keyboard navigation, `aria-controls` contract, and `isBusy` tab-switch lock using `onValueChange` + native `<TabsTrigger>` buttons (`src/components/auth/auth-card.tsx:459-468`).
- [x] [patch] Reset `googlePending` on bfcache restore (`pageshow`) and guard synchronous double-submit races in `AuthCard` (`src/components/auth/auth-card.tsx:261-367`).
- [x] [patch] Preserve `EMAIL_NOT_CONFIRMED` alert and `Resend link` control across client validation errors in `AuthCard` (`src/components/auth/auth-card.tsx:336-358`).
- [x] [patch] Key `AuthCard` resend cooldown `useEffect` (`src/components/auth/auth-card.tsx:185-191`) on `cooldownSeconds > 0` instead of `cooldownSeconds` so `setInterval` does not recreate on every tick.
- [x] [patch] Clear `password` in `AuthCard` login mode when `loginWithEmailAction` returns `SERVICE_UNAVAILABLE` (`src/components/auth/auth-card.tsx:387-395`) to match `spec-1-1` Matrix and the `catch` branch.
- [x] [patch] Sanitize repeated `string[]` searchParams, trim `email`, and compute `hasExplicitNext` from validated `next` across auth pages (`src/app/(auth)/{login,signup,check-email}/page.tsx`).
- [x] [patch] Add pending `<Spinner />` + `"Retrying…"` feedback on error boundary `Try again` buttons (`src/app/(app)/error.tsx`, `src/app/error.tsx`) and add an `<h1>` heading in `GlobalSegmentError` (`src/app/error.tsx`).
- [x] [patch] Guard `displayName` nullability, use surrogate-safe `Array.from(source)[0]` in `getInitial`, and prevent immediate dropdown close during sign-out (`event.preventDefault()`) in `AccountMenu` (`src/components/shell/account-menu.tsx:36-39, 57, 152-178`).
- [x] [patch] Add unit tests in `tests/unit/auth-card.test.tsx` for Google OAuth success/reject, offline guards, `signedOut` toast, fake-timer resend countdown, `signupWithEmailAction`/`loginWithEmailAction` branches, `tabHref`, and `sessionStorage` sync.
- [x] [patch] Add unit tests in `tests/unit/auth-pages.test.tsx` covering `LoginPage` (`google_failed`, `service_unavailable`, `unconfirmed` without email, array params, `signedOut`/`deleted`/`next`) and `SignupPage` prop wiring.
- [x] [patch] Add unit tests in `tests/unit/auth-pages.test.tsx` covering `CheckEmailPage` and `CheckEmailCard` missing/whitespace email fallback and `hasExplicitNext` `?next=...` preservation.
- [x] [patch] Add unit tests in `tests/unit/error-not-found.test.tsx` covering `AppError` (`src/app/(app)/error.tsx`) and `GlobalSegmentError` (`src/app/error.tsx`) retry and pending states.
- [x] [patch] Add unit tests in `tests/unit/error-not-found.test.tsx` covering `NotFound` (`src/app/not-found.tsx`) heading, copy, and `"Go to Today"` `<Link href="/workspace">`.
- [x] [patch] Add unit tests covering `HomePage` (`src/app/page.tsx`), `AppLayout` (`src/app/(app)/layout.tsx`), `AccountMenu` sign-out/theme/fallback branches, `AppShell` toggle/tablet/nested-title branches, and `RouteHeading` focus behavior.

#### Rejected (Group B)

- [false] `AuthCard` offline toast `"You're offline. We'll retry when you're back."` & once-per-mount ref — verbatim `EXPERIENCE.md#state-patterns` copy per prior `Review Triage Log` (`line 108`).
- [low] `router.refresh()` after `router.replace()` on login success — intentional Next.js RSC Router Cache invalidation on auth change.
- [low] `AppShell` SSR `useState(true)` tablet flash & breakpoint `syncBreakpoint` resize handling — avoids SSR/client hydration mismatch while preserving responsive `<1024px` collapse.
- [false] `(app)/layout.tsx:10` hardcoded `"/workspace"` redirect & layout error reaching `src/app/error.tsx` — pathname forwarding is already tracked in `deferred-work.md`, and layout errors fall back to root `src/app/error.tsx` by Next.js App Router design.
- [false] `LoginPage` missing `error=service_unavailable` banner handling — already implemented at `HEAD` in `src/app/(auth)/login/page.tsx:53-57`.
- [false] `(app)/layout.tsx:16` static `pageTitle="Today"` — resolved dynamically at `HEAD` via `getTopBarTitle` in `src/components/shell/app-shell.tsx:51-65, 79`.

### Review Findings (Group C: UI Primitives & Test Suite — 2026-12-23)

- [x] [patch] Update `Alert` destructive variant (`src/components/ui/alert.tsx:11-12, 41`) to use `border-destructive/30 bg-destructive-surface text-destructive` without truncating `AlertTitle` (`leading-snug`).
- [x] [patch] Fix `TabsTrigger` light-mode contrast (`text-muted-foreground` instead of 4.14:1 `text-foreground/60`), raise `TabsList` horizontal height to `h-11`, remove `shadow-sm`, and add overflow safety (`src/components/ui/tabs.tsx:28, 66`).
- [x] [patch] Replace hardcoded `text-white` and `dark:bg-destructive/60` in `Button` and `Badge` destructive variants (`src/components/ui/button.tsx:13`, `src/components/ui/badge.tsx:15`) with `text-destructive-foreground` and `hover:bg-destructive/90`.
- [x] [patch] Align `Input` primitive (`src/components/ui/input.tsx:10`) with `DESIGN.md` (`bg-card`, no `shadow-xs`, remove `disabled:pointer-events-none` blocking `disabled:cursor-not-allowed`).
- [x] [patch] Filter empty/whitespace error messages before deduplication and length checks in `FieldError` (`src/components/ui/field.tsx:199-219`) to avoid empty `<ul>` alerts.
- [x] [patch] Fix `CardHeader` `minmax(0, 1fr)_auto` grid overflow (`src/components/ui/card.tsx:22`), `SheetContent` `top`/`bottom` scroll bounds & `Close` hit target/focus-visible (`src/components/ui/sheet.tsx:67-80`), and `TooltipContent` `max-w` (`src/components/ui/tooltip.tsx:44`).
- [x] [patch] Harden `SidebarProvider` (`openRef`, editable-target/modifier guards on `Cmd/Ctrl+B`), mobile `Sidebar` props & `showCloseButton={false}`, and deterministic `SidebarMenuSkeleton` width (`src/components/ui/sidebar.tsx:74-205, 610`).
- [x] [patch] Increase `eslint-admin-rule.test.ts` timeouts to `60_000`ms so cold ESLint config loading does not time out under full-suite parallel load.
- [x] [patch] Restore default `window.matchMedia` stub in `tests/unit/setup.ts` `afterEach` if cleared by `vi.resetAllMocks()`.
- [x] [patch] Harden `loadLocalEnvFile` (handle `export`, unquoted `# comments`, and matched quotes) and `buildTaggedTestEmail` (`E2E_INBOX` validation) in `tests/helpers/env.ts`.
- [x] [patch] Collect matched IDs before deleting in `deleteTaggedTestUserByEmail` (avoiding offset-shift skips and error masking) and isolate per-user failures in `deleteTaggedTestUsers` (`tests/helpers/supabase-admin.ts:58-120`).
- [x] [patch] Wrap `tests/integration/students-rls.test.ts` cleanup `pool.end()` in `try/finally`, add `anonClient.rpc("ensure_student")` denial assertion, and cover `full_name` / `{}` `ensure_student()` self-heal.
- [x] [patch] Assert `signupWithEmailAction` return value, `first_name` metadata, and empty-`identities` duplicate obfuscation in `tests/unit/actions.test.ts`, plus add `tests/unit/ui-primitives.test.tsx`.
- [x] [patch] Strengthen `tests/e2e/auth.spec.ts` with resilient `afterAll` cleanup, tab-switch email retention + keyboard Enter/Tab/Escape/Ctrl+B checks, `public.students` & post-signup/expired-link no-session checks, non-default `/settings` `next` round-trip, `Light`/`Dark`/`System` persistence checks, and `375/800/1280` overflow checks.

#### Rejected (Group C)

- [low] `alert.tsx:6` `grid-cols-[0_1fr]` non-slot direct child fallback — all PrepFlow alerts wrap body copy in `<AlertDescription>`.
- [low] `sonner.tsx:16-36` `{...props}` overriding `className`/`style` — standard shadcn wrapper; no callers override theme variables.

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
