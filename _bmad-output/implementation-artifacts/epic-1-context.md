# Epic 1 Context: Student Onboarding & Diagnostic

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Establish the foundational Next.js 16 + `shadcn/ui` + Supabase Auth/PostgreSQL substrate, cross-cutting student isolation/audit/telemetry rails, canonical topic taxonomy and diagnostic item seed, `TargetGoal` capture, `<= 10`-minute baseline diagnostic (with skip/self-rating fallback), and complete account deletion. This turns new signups into calibrated learners with a persisted goal, initial `ReadinessScore` (or `uncalibrated` state), and shared data foundation for Roadmaps, Practice, Mocks, Dashboard, and AI Help.

## Stories

- Story 1.1: Student signs up and logs in via Supabase Auth
- Story 1.5: Authorization audit log and activation telemetry
- Story 1.3: Seed canonical topic taxonomy and diagnostic item set
- Story 1.2: Student sets target goal and completes baseline diagnostic
- Story 1.4: Student deletes their account

## Requirements & Constraints

- **Authentication & Route Guard:** Support email/password, Google OAuth (only OAuth provider), and logout via Supabase Auth. Email confirmation is mandatory—unverified users cannot reach any protected route or server action. Confirmation emails use a custom free-tier transactional SMTP provider. Google sign-in with the same verified email links to the existing account; unverified emails are never linked. Unauthenticated hits on protected routes redirect to `/login?next={path}`.
- **Student Profile & Target Goal:** Email signup requires a first name (populated from Google profile on OAuth) stored as display name on `Student`; browser IANA `timezone` is captured once at onboarding (fallback `Asia/Kolkata`) and changed only in settings. `TargetGoal` captures SWE/tech role track (v1 is SWE/tech only), target tier/companies, and a future target date; at most one `active` goal per student (transitions to `expired` when the date passes, checked on read).
- **Diagnostic & Calibration:** Keep the baseline diagnostic `<= 10` minutes to guard onboarding completion (`>= 70%` of started onboardings) and support 24h signup-to-first-practice activation. Persist diagnostic answers as `PracticeAttempt` rows with `source = 'diagnostic'` before confirming. Skipping stores self-rated topic levels only as a skill profile for roadmap ordering—never in readiness math—and leaves `ReadinessScore` `uncalibrated` until 5 scored attempts exist.
- **Canonical Seed & Provenance:** Seed `TopicModule` (DSA structured after Striver's A-Z Sheet; Core CS & Aptitude after `prepinsta.com`, structure only—no copied problems/solutions) and diagnostic `PracticeItem` rows with original or openly licensed content. Every `TopicModule`, `PracticeItem`, and answer-key row must carry `source` and `license`.
- **Durability & Isolation:** Never return or show save success before Postgres commits. Enforce student data isolation: cross-student reads by ID are denied, presented identically to "not found" in UI, and logged as authorization audit events.
- **Account Deletion:** Confirmed deletion in settings removes the student's auth user and every record they own, retains only a hashed student ID in audit events, and ends the session.
- **Free-Tier Guardrails:** Operate within `$0/month` constraints (Vercel Hobby, Supabase Free 500 MB DB / 50k MAUs). Surface typed errors on DB/write failures without optimistic success.

## Technical Decisions

- **Modular Monolith & Proxy:** Next.js `16.5.0` App Router + TypeScript, with `src/modules/onboarding/` owning onboarding tables and exposing service functions (no cross-module direct table access). `src/proxy.ts` calls `updateSession()` (`src/lib/supabase/proxy.ts`) to refresh cookies; every server action and route handler re-checks auth and email confirmation independently.
- **Supabase Stack & Secrets:** `@supabase/supabase-js` `2.120.0`, `@supabase/ssr` `0.12.7`, Node `22+`. Never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` via `NEXT_PUBLIC_`. Restrict `SUPABASE_SERVICE_ROLE_KEY` to `src/lib/supabase/admin.ts`, imported only by seed, audit, scoring, and account-deletion code (enforced via ESLint `no-restricted-imports`).
- **Schema, RLS & Writes:**
  - `students` row (`status`: `onboarding` -> `active` <-> `paused`) is inserted by DB trigger on `auth.users` insert; app logic also handles/backfills a missing row.
  - RLS on every table: `auth.uid() = student_id` on student-owned tables; `SELECT`-only for `authenticated` on `topic_modules`, `practice_items`, attempts, scores, and snapshots. All writes go through server actions, route handlers, or `SECURITY DEFINER` functions.
  - Answer keys and reference solutions live in separate tables with **no** student `SELECT` policy; scoring is server-side.
  - Submit actions require a client idempotency key with a unique constraint on `(student_id, idempotency_key)` so retries return the existing row.
  - Student-owned tables reference `students(id) ON DELETE CASCADE`; `students` references `auth.users ON DELETE CASCADE`.
- **Audit Log & Telemetry:**
  - Explicit server ownership checks before reading by ID; mismatch inserts `authz_denied` (actor, resource type, resource id, `occurred_at`) into append-only `audit_events` via admin client (no student `SELECT`/`UPDATE`/`DELETE`) and returns `{ ok: false, error: { code: 'FORBIDDEN' } }`.
  - Single Postgres `events` table (`student_id`, `name`, `props jsonb`, `occurred_at`) written only via `SECURITY DEFINER` `log_event()` stamping `auth.uid()`, no student `SELECT`. Never store name or email in `props`. Epic 1 events: `student_created`, `onboarding_started`, `diagnostic_started`, `diagnostic_completed`, `diagnostic_skipped`.
- **Initial ReadinessScore:** Server-computed from last 30 days of scored attempts (`diagnostic` attempts included). Per `TopicModule`: difficulty-weighted accuracy (`easy`: 1, `medium`: 2, `hard`: 3; `self_reported` half weight), averaged across active roadmap modules (unattempted = 0; **Story 1.2 open question:** Story 2.1 Roadmaps do not exist yet, so initial topic denominator—published canonical taxonomy vs attempted diagnostic topics—must be settled in Story 1.2 planning), scaled `0–100`; `uncalibrated` under 5 scored attempts (`stale` after 14 days idle or while `paused`). Writes a `ReadinessSnapshot` on recomputation.
- **Attempt Timezone & Streaks (AD-13):** `students.timezone` is stored once at onboarding (browser IANA zone, fallback `Asia/Kolkata`, changed only in settings). Each `PracticeAttempt` (including `source = 'diagnostic'`) stores the student's timezone at write time (`AD-13`), so local streak-day history is deterministic and never recomputed.
- **Conventions:** `snake_case` plural SQL tables (`uuid` PKs for student rows, stable `text` slugs for canonical content), UTC `timestamptz`, typed responses `{ ok: true, data }` / `{ ok: false, error: { code, message } }`.

## UX & Interaction Patterns

- **Design System:** Study-notebook theme using only `shadcn/ui` primitives installed via shadcn MCP (`src/components/ui/`) and CSS tokens (`Lexend` UI, `JetBrains Mono` code, `--radius: 0.5rem`, light/dark via `next-themes` `attribute="class"`). No raw hex values, no card shadows (hairline borders only), no emoji, `lucide-react` icons only.
- **Visual Hierarchy:** Ink blue (`primary`) for one primary action per view; highlighter (`highlight-soft` / `highlight`) strictly for the active sidebar item and at most one next-step card per screen. Graph-paper ground appears **only** on auth and check-email pages.
- **Surfaces & Flows:**
  - **Auth (`/login`, `/signup`, `/check-email`):** Centered `400px` card on graph-paper ground; `Tabs` switch `/login` and `/signup` preserving email; Google button ("Continue with Google") above email form; password toggle and "At least 6 characters." helper on signup; `/check-email` shown for both new and existing emails; unconfirmed login shows `Alert` with a 60s-cooldown **Resend link** ghost button.
  - **Today (`/workspace`):** App shell (`240px` `Sidebar` collapsible to icon rail on tablet, `Sheet` on mobile, listing only shipped surfaces + footer account menu with name, email, Theme, Sign out), breadcrumb top bar, `"Welcome, {firstName}."` heading, and one next-step card (placeholder in 1.1, diagnostic CTA in 1.2). `/` redirects to `/workspace` or `/login`.
  - **Diagnostic (`/diagnostic`):** Focus layout (no sidebar, slim top bar, `max-w-3xl` column, explicit "Exit" with `AlertDialog` confirmation if progress would be lost).
- **Forms, States & Accessibility:** Validate on submit then on change (`Field` + `FieldError`, focus first invalid field); server errors in `Alert variant="destructive"` above submit; `Spinner` + verb on pending buttons; `Skeleton` matching layout for loading; `sonner` toasts only for actionless confirmations ("Saved.", "Signed out."); `AlertDialog` (Cancel focused) for account deletion. Calm, sentence-case second-person copy; WCAG 2.2 AA contrast and keyboard flow (`h1` focus on navigation, `>= 40px` controls, `16px` inputs, `tabular-nums` for numbers).

## Cross-Story Dependencies

- **Build sequence (1.1 -> 1.5 -> 1.3 -> 1.2 -> 1.4):** 1.1 creates auth/RLS/workspace substrate (requires human setup of Supabase project/keys, Google OAuth, custom SMTP); 1.5 (depends on 1.1) adds audit/telemetry before student prep records; 1.3 (depends on 1.1) seeds taxonomy/items before diagnostic; 1.2 (depends on 1.3, 1.5) persists goal/diagnostic/initial readiness; 1.4 (depends on 1.1, 1.5) implements cascading account deletion with hashed audit retention.
- **Downstream Consumers:** `E02`–`E06` build on 1.1 (auth/RLS) and 1.5 (audit/telemetry); `E02`–`E05` read 1.3's canonical `TopicModule` taxonomy; `E02` (story 2.1) depends on 1.2 (`TargetGoal` and diagnostic/self-rating profile); `E06` (story 6.1) depends on 1.1 for authenticated sessions.
