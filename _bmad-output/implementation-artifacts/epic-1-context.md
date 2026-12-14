# Epic 1 Context: Student Onboarding & Diagnostic

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Take a new student from signup to a calibrated starting point: they log in, set a target placement goal and date, complete (or skip and self-rate) a baseline diagnostic of 10 minutes or less, and land in their workspace with an initial skill profile. The epic also lays the substrate every later epic uses: the app, auth and data isolation, the audit log, telemetry, and the topic taxonomy. It moves the activation metric: signups completing the diagnostic plus a first practice item within 24 hours (60% passable, 75% good).

## Stories

Listed in build order.

- Story 1.1: Student signs up and logs in via Supabase Auth
- Story 1.5: Authorization audit log and activation telemetry
- Story 1.3: Seed canonical topic taxonomy and diagnostic item set
- Story 1.2: Student sets target goal and completes baseline diagnostic
- Story 1.4: Student deletes their account

## Requirements & Constraints

- **Auth:** email/password and Google only. Email confirmation is required; unconfirmed users reach no protected route or server action. One account per verified email: Google links to an existing confirmed account, never to an unverified one. Logout is in scope.
- **Display name:** email signup requires a first name; Google fills it from the profile.
- **Goal:** SWE/tech tracks only. Capture role track, target tier and a placement date after today; persist before confirming.
- **Diagnostic:** each answer is a PracticeAttempt with source `diagnostic`, saved before completion is shown. Skipping stores self-ratings as a skill profile that only orders the Roadmap; they never feed the ReadinessScore.
- **Isolation:** cross-student access returns no data and records an audit event.
- **Content:** Striver's A-Z Sheet, prepinsta.com and LeetCode are structural references only. Never copy their problems or solutions. Seed original or openly licensed content, with `source` and `license` on every topic, item and answer-key row.
- **Deletion:** removes the account and every record the student owns, and ends the session.
- **Drop-off guard:** at least 70% of started onboardings should complete the diagnostic.
- **Cost:** $0/month on free tiers; confirmation mail uses custom SMTP.

## Technical Decisions

- **Stack:** one Next.js 16.5.0 App Router + TypeScript app, Tailwind v4, Node 22+, `@supabase/supabase-js` 2.120.0, `@supabase/ssr` 0.12.7. Pin unversioned dependencies exactly at first install.
- **Layout:** domain code in `src/modules/<domain>/` (this epic: `onboarding`); Supabase helpers in `src/lib/supabase/` (`client`, `server`, `proxy`, `admin`); SQL in `supabase/migrations/` and `supabase/seed/`. A module touches only its own tables; others call its exported service functions.
- **Route interception:** `src/proxy.ts` (not `middleware.ts`) calls `updateSession()`. It is not the authorization boundary: every server action and route handler re-checks the user and email confirmation.
- **Student row:** a trigger on `auth.users` insert creates it with status `onboarding` (then `active`, `paused`). The app must tolerate a missing row.
- **RLS:** on for every student-owned table (`auth.uid() = student_id`) and for content tables (read-only to `authenticated`). Attempt, score and snapshot tables are SELECT-only for students; writes go through server code or SECURITY DEFINER functions. Answer keys sit in separate tables with no student SELECT; scoring is server-side.
- **Service role:** key used only in `admin.ts`, imported only by seed, audit, scoring and account-deletion code, enforced by an ESLint import rule. Never `NEXT_PUBLIC_`.
- **Audit:** before reading a record by id, the owning module checks ownership. A mismatch writes `authz_denied` (actor, resource type, resource id, time) to append-only `audit_events` and returns `FORBIDDEN`. Students cannot read the table.
- **Telemetry:** one `events` table (`student_id`, `name`, `props jsonb`, `occurred_at`), written server-side through `log_event()`, unreadable by students, never holding name or email. Fixed names for this epic: `student_created`, `onboarding_started`, `diagnostic_started`, `diagnostic_completed`, `diagnostic_skipped`.
- **Taxonomy:** DSA, Core CS and Aptitude. Every PracticeItem references a canonical TopicModule (stable text ID) and a tier (`easy`, `medium`, `hard`).
- **TargetGoal:** at most one `active` per student (partial unique index); becomes `expired` when its date passes, checked on read.
- **ReadinessScore v1:** computed only from recorded attempts: per-topic accuracy over the last 30 days, weighted easy 1, medium 2, hard 3; averaged across the active Roadmap's topics (unattempted count 0), scaled 0-100. `uncalibrated`, with no number, until 5 scored attempts. Each recomputation writes a ReadinessSnapshot.
- **Timezone:** store the browser IANA zone on the student at onboarding (fallback `Asia/Kolkata`); each attempt also stores the zone at write time.
- **Deletion:** student-owned tables cascade from `students`, which cascades from `auth.users`. Delete the auth user via the admin module; `audit_events` keep only a hashed student id.
- **Conventions:** snake_case plural tables; uuid keys for student records; `timestamptz` in UTC; `{ ok: true, data } | { ok: false, error: { code, message } }` results. Submits carry an idempotency key, unique per student; a retry returns the existing row.

## UX & Interaction Patterns

- Compose screens only from shadcn/ui components installed via the shadcn MCP, plus DESIGN.md theme tokens. No raw hex, no other UI libraries; Card radius/shadow is the only allowed edit to an installed file. Ship light, dark and system themes.
- **Layouts:** auth pages use a centered card on graph paper; the workspace uses the sidebar shell, showing only shipped surfaces (Today plus the account menu); the diagnostic uses the focus layout, with no sidebar and an Exit that confirms if progress would be lost.
- **Today:** `/workspace` is a placeholder in 1.1; 1.2 replaces it with a diagnostic next-step card. One primary action per view.
- **Redirects:** logged-out hits go to `/login?next={path}` and return there after login.
- **Forms:** validate on submit, then per field; field errors inline, server errors in one Alert above the button and never as toasts.
- **Saving:** show success only after the server confirms. On failure, keep the answer on screen and offer a retry.
- **Denials:** another student's record looks exactly like "not found"; never say "access denied". Signing up with a registered email shows the same check-email page.
- **Destructive actions:** AlertDialog naming the consequence, Cancel focused.
- **Voice and access:** calm, plain sentence case, no emoji or exclamation marks. WCAG 2.2 AA contrast and full keyboard use; laptop-first, fully usable on phones.

## Cross-Story Dependencies

- 1.1 blocks everything and needs a person to provision Supabase, keys, the Google provider and SMTP. 1.5 and 1.3 need 1.1; 1.2 needs 1.3 and 1.5; 1.4 needs 1.1 and 1.5.
- 1.2 writes attempts and scores that the practice and readiness modules own in later epics, so it must establish those tables and service seams.
- **Unresolved:** the score formula averages over the active Roadmap, which does not exist until Epic 2 story 2.1. Settle the topic set for the initial score before building 1.2.
- Story 2.1 needs the goal and diagnostic profile from 1.2; Epics 2-5 read the 1.3 taxonomy; all epics use the 1.5 audit log, and Epics 3, 4 and 6 emit through its events table; story 6.1 needs 1.1.
