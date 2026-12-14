---
title: "PrepFlow — Architecture Spine"
template: arch-spine
label: "Architecture Spine"
version: 1.1.0
category: delivery
status: final
created: "2026-12-05"
updated: "2026-12-05"
---

# PrepFlow — Architecture Spine

## Table of Contents
- [Context and inherited invariants](#context-and-inherited-invariants)
- [Coupling radar](#coupling-radar)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries)
- [Architecture decisions](#architecture-decisions)
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Contract index](#contract-index)
- [Capability map](#capability-map)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)

## Context and inherited invariants
**Paradigm:** one Next.js modular monolith on Supabase (Postgres + Auth + RLS), with the database as the single source of truth (`AD-1`, `AD-2`).
**Constraint:** \$0/month fixed infrastructure — Vercel Hobby, Supabase Free and Google AI Studio free tier — under the conditions in [Operations risks](#structural-seed-and-operations).

This Architecture Spine governs all epics (`E01`–`E06`) defined in the finalized [PrepFlow Initiative PRD](../../prds/prd-prepflow-2026-12-05/prd.md). Settled product decisions A1–A16 (2026-12-05) are in the [initiative Notes](../../initiative-prepflow.md#notes).

- **Inherited OKRs:** `OKR-1` Weekly Prep Consistency, `OKR-2` Diagnostic-to-Practice Activation, `OKR-3` Weak-Topic Recovery Rate, plus the two counter-metrics (shallow completion, onboarding drop-off). Thresholds live only in the [PRD OKRs section](../../prds/prd-prepflow-2026-12-05/prd.md#okrs).
- **Inherited Invariants:** `INV-1` Progress Durability, `INV-2` Readiness Traceability, `INV-3` Student Data Isolation, `INV-4` Timed Mock Integrity, `INV-5` AI Key & Free-Tier Quota Protection ([PRD Invariants](../../prds/prd-prepflow-2026-12-05/prd.md#invariants)).
- **Inherited Shared Nouns:** `Student`, `TargetGoal`, `Roadmap`, `TopicModule`, `PracticeItem`, `PracticeAttempt`, `MockAssessment`, `MockAttempt`, `ReadinessScore`.
- **Architecture nouns added here:** `RoadmapItem`, `WeakTopicFlag`, `ReadinessSnapshot` (see [data model](#structural-seed-and-operations)).

## Coupling radar
Sweeping `Saved for this epic` notes across `E01`–`E06` surfaces four cross-cutting rails:
1. **Unified Auth & Row-Level Isolation (`E01`–`E06`):** Every epic reads student-owned records; Supabase Auth JWT + RLS enforces `INV-3` at the database (`AD-2`), explicit ownership checks make denials auditable (`AD-7`), and writes go only through server code (`AD-8`).
2. **Content Hierarchy (`E01`–`E05`):** One `TopicModule → PracticeItem` taxonomy, seeded by `E01` story 1.3, so roadmaps, practice, mocks and graphs aggregate on identical IDs (`AD-6`, `AD-15`).
3. **Attempt Event Stream (`E03`, `E04`, `E05`):** `PracticeAttempt` and `MockAttempt` drive `ReadinessScore`, **Daily Streak**, **Trajectory graph** and **Progress graph** (`AD-3`, `AD-9`, `AD-13`).
4. **Server-Side AI Proxy & Quota Guard (`E06`, `E04`):** quota rules are stated once in `AD-5`.

## Design paradigm and boundaries
**Paradigm:** **Modular Monolith** in Next.js (App Router, TypeScript) backed by Supabase (PostgreSQL + Auth).

- **Presentation & UI (`src/app/`, `src/components/`):** composed per `AD-12`; library versions in [Stack](#stack).
- **Domain Modules (`src/modules/`):** `onboarding`, `roadmap`, `practice`, `mocks`, `readiness`, `ai-tutor`. Each module owns its tables; other modules call its exported service functions, never its tables (`AD-1`, `AD-8`).
- **Data & Auth Layer (Supabase Postgres + Auth):** single source of truth; RLS keyed on `auth.uid()`.
- **External Adapters (`src/lib/adapters/`):** thin wrappers for Google AI Studio (`@google/genai`) and the stub `code-runner.ts` (no live sandbox in v1, A7).
- **Request interception:** `src/proxy.ts` (Next.js 16 `proxy` convention, formerly `middleware.ts`) calls `updateSession()` from `src/lib/supabase/proxy.ts` to refresh the session cookie. It is not the authorization boundary: every server action and route handler re-checks the user and email confirmation (`AD-2`).

```mermaid
flowchart TD
    UI[Next.js App Router + shadcn/ui] --> Proxy[src/proxy.ts → lib/supabase/proxy.ts updateSession]
    Proxy --> Mod[Domain Modules: onboarding / roadmap / practice / mocks / readiness / ai-tutor]
    Mod --> DB[(Supabase PostgreSQL + RLS)]
    Mod --> Admin[lib/supabase/admin.ts - service role, restricted]
    Admin --> DB
    Mod --> AI[Google AI Studio Adapter - @google/genai]
    Mod --> Runner[Code Runner Adapter - stub in v1]
    Mod --> Tel[events table - AD-11]
```

## AI and probabilistic boundaries
- **Deterministic ownership:** Auth, `ReadinessScore` math (`AD-9`), **Daily Streak** (`AD-13`), **Trajectory graph** pace math, mock timers (`AD-4`, `AD-10`) and database commits (`INV-1`) are deterministic — never delegated to an LLM.
- **Probabilistic boundary (`E06`):** `@google/genai` is used only for student Q&A, concept explanations and Socratic hints. Model ID (e.g., `gemini-2.5-flash`) comes from environment/config, never hardcoded.
- **Grounding & Isolation:** prompt context is assembled server-side from the authenticated Student's current `TopicModule` or `PracticeItem` only (`INV-3`); topic grounding ships in story 6.3 (A14).
- **Quota, fallbacks, privacy and mock lockout:** stated once in `AD-5`.

## Architecture decisions
`AD-*` **Binds** lines are the source of truth for which epics an AD governs; the [Capability map](#capability-map) is derived from them.

### AD-1 — Modular Monolith on Next.js App Router
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Premature microservices, CORS/auth-token duplication, and separate deployment overhead.
- **Rule:** Ship one Next.js (App Router, TypeScript) application with server modules under `src/modules/<domain>/`. A module's tables are touched only by that module; cross-module calls go through exported service functions (enforced by `AD-8`).
- **Why:** Minimizes latency (`OKR-2` activation) and operational cost for a free-tier student platform.
- **Status:** `[ADOPTED]`

### AD-2 — Supabase Auth + PostgreSQL with Row-Level Security
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Custom auth/session bugs, webhook sync drift, duplicate accounts, and cross-student data leaks (`INV-3`).
- **Rule:**
  - Supabase Auth (`@supabase/ssr` + `@supabase/supabase-js`) with email/password and **Google as the only OAuth provider** (A11).
  - Email confirmation required; unverified users reach no protected route or server action (A12).
  - Confirmation mail goes through a free-tier transactional email provider configured as Supabase custom SMTP (A10).
  - Supabase identity linking joins a Google login to an existing account with the same **verified** email; unverified emails are never linked (A11).
  - A DB trigger on `auth.users` insert creates the `students` row (`status = onboarding`); the app tolerates a missing row (creates it or routes to onboarding, never errors).
  - RLS enforces `auth.uid() = student_id` on every student-owned table.
- **Why:** Free tier (50,000 MAUs), zero-maintenance integration, and DB-enforced tenant isolation (`INV-3`).
- **Status:** `[ADOPTED]`

### AD-3 — Server-Derived Readiness, Streak, and Trajectory Calculations
- **Binds:** `E03`, `E04`, `E05`
- **Prevents:** Client-tampered streaks, stale/divergent readiness scores (`INV-2`), and inconsistent graphs.
- **Rule:** Compute `ReadinessScore` (`AD-9`), **Daily Streak** (`AD-13`), **Trajectory graph** and **Progress graph** series on the server solely from persisted `PracticeAttempt` and `MockAttempt` rows (`INV-1`, `INV-2`). Self-ratings never feed them.
- **Why:** One derivation path makes every number reproducible from attempts and impossible to set from the browser.
- **Status:** `[ADOPTED]`

### AD-4 — Server-Authoritative Mock Timer
- **Binds:** `E04`
- **Prevents:** Client clock manipulation and late submissions bypassing `INV-4`.
- **Rule:** On mock start, record `started_at` and `expires_at` (DB clock) on `MockAttempt`. The client timer is display only. Edge behavior is fixed in `AD-10`.
- **Why:** The database clock is the only clock the Student cannot change.
- **Status:** `[ADOPTED]`

### AD-5 — Server-Proxied Google AI Studio Free-Tier Gateway
- **Binds:** `E04`, `E06`
- **Prevents:** Client API key exposure, unthrottled free-tier quota exhaustion (`INV-5`), PII leaving to Google, and AI help during a live mock (`INV-4`).
- **Rule:** This is the single statement of AI quota rules.
  - Call `@google/genai` only from server routes/actions with `process.env.GEMINI_API_KEY`.
  - Counters live in Postgres, updated atomically (single `INSERT … ON CONFLICT … DO UPDATE … RETURNING` or a SECURITY DEFINER function). No in-memory limits — serverless instances don't share memory.
  - Order of checks: (1) email confirmed (`AD-2`); (2) no in-progress `MockAttempt` for this Student, else refuse with a clear message (A5; `mocks` exposes the check); (3) **global** project-wide per-minute and per-day budget; (4) **per-student** per-minute and daily cap. Limits come from config, set below the published free-tier quota.
  - Daily counters reset at midnight `America/Los_Angeles` (Pacific), aligned with the Gemini API daily quota reset.
  - Max output tokens per response is capped in config.
  - Every non-OK Gemini outcome (429, 5xx, timeout, safety block, empty response) maps to a typed fallback (`{ ok: false, error: { code: 'AI_UNAVAILABLE' | 'AI_RATE_LIMITED' | 'AI_BLOCKED' | 'AI_EMPTY' } }`) that points the Student to hints/solutions and does **not** consume the Student's quota (counter is refunded or only incremented on success). Practice (`E03`) never breaks.
  - Prompts never contain the Student's name or email; the chat UI shows a short privacy notice (A10). Prompts are retained ≤ 30 days (`AD-14`).
- **Why:** The free tier is one shared project quota; only DB-backed counters work across serverless instances.
- **Status:** `[ADOPTED]`

### AD-6 — Shared Content Taxonomy Across DSA, Core CS, and Aptitude
- **Binds:** `E01`, `E02`, `E03`, `E04`, `E05`
- **Prevents:** Orphaned mock tags or practice items that fail to update roadmap milestones and progress graphs.
- **Rule:** Every `PracticeItem` and mock question references a canonical `TopicModule` ID and difficulty tier (`easy`, `medium`, `hard`). The taxonomy and the diagnostic item set are seeded by `E01` story 1.3 (A2); `E02` orders Roadmaps over it and does not create it.
- **Why:** Readiness, progress and weak-topic flags aggregate on the same IDs.
- **Status:** `[ADOPTED]`

### AD-7 — Authorization Audit (`INV-3`)
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Cross-student reads going unnoticed — RLS denies silently by returning empty rows.
- **Rule:** Before reading any record by id on behalf of a Student, the owning server module checks ownership explicitly. On mismatch it writes `authz_denied` (actor student id, resource type, resource id, occurred_at) to an append-only `audit_events` table and returns `{ ok: false, error: { code: 'FORBIDDEN' } }`. `audit_events` is inserted via the service-role admin module only; no Student SELECT, UPDATE or DELETE. Built in `E01` story 1.5 (A16).
- **Why:** `INV-3` requires a recorded audit event, which RLS alone cannot produce.
- **Status:** `[ADOPTED]`

### AD-8 — Write Paths and Secret Confinement
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Students writing attempts/scores directly through the Supabase REST API with the public key (bypassing timers and streak logic), reading answer keys from the browser, service-role misuse, and duplicate submissions on retry.
- **Rule:**
  - On attempt, score, streak, flag and snapshot tables, Students get **SELECT only**. All writes go through server actions/route handlers or SECURITY DEFINER functions.
  - Answer keys and reference solutions live in separate tables with **no Student SELECT policy**. Scoring is server-side; a solution is revealed only after an attempt, through a server action.
  - Content tables (`topic_modules`, `practice_items`, mock questions) have RLS enabled: read-only for `authenticated`.
  - `SUPABASE_SERVICE_ROLE_KEY` is used only in `src/lib/supabase/admin.ts`, imported only by seed, audit, scoring and account-deletion code; an ESLint `no-restricted-imports` rule enforces it.
  - Each domain module owns its tables; other modules call its exported service functions (makes `AD-1` enforceable).
  - Every submit carries a client idempotency key; `(student_id, idempotency_key)` has a unique constraint, and a retry returns the existing row.
- **Why:** The anon key is public by design; only RLS plus server-only writes keep integrity.
- **Status:** `[ADOPTED]`

### AD-9 — ReadinessScore v1 Formula
- **Binds:** `E01`, `E03`, `E04`, `E05`
- **Prevents:** A baseline that `E05` cannot reproduce, divergent formulas across epics, and divide-by-zero on new accounts (`INV-2`).
- **Rule:**
  - **Inputs:** scored attempts from the last 30 days — diagnostic PracticeAttempts (source `diagnostic`, A1), practice PracticeAttempts and finalized MockAttempt answers. Self-ratings never feed it.
  - **Per TopicModule:** difficulty-weighted accuracy, weights easy 1, medium 2, hard 3; `self_reported` coding attempts count at half weight (A7). `score_t = Σ(w·correct) / Σ(w)`.
  - **Overall:** mean of `score_t` across the active Roadmap's TopicModules (unattempted modules count as 0), scaled 0–100.
  - **States:** `uncalibrated` until 5 scored attempts (no number shown, no division); `current`; `stale` after 14 days without attempts or while the Student is `paused`.
  - **Recompute** on attempt insert and mock finalize; each recomputation writes a `ReadinessSnapshot` row (history for the Trajectory graph).
  - `E05` may tune weights, not inputs.
- **Why:** Fixes A1/A3 so `E01`'s initial score and `E05`'s dashboard are the same function of the same rows.
- **Status:** `[ADOPTED]`

### AD-10 — Mock Timer Edges
- **Binds:** `E04`
- **Prevents:** Lost answers on disconnect, double attempts, ambiguous late submits, and attempts stuck in progress (`INV-4`).
- **Rule:**
  - At start, snapshot the time limit and question ids onto the `MockAttempt`.
  - At most one in-progress attempt per Student per MockAssessment (partial unique index `WHERE status = 'in_progress'`); start returns the existing row.
  - Autosave each answer as it is given.
  - Answers saved by `expires_at + 5 s` grace (DB clock) count; anything later is rejected.
  - Expired attempts finalize lazily on any read: score the saved answers, set status `expired`. Explicit submit sets `submitted`.
- **Why:** One deterministic rule for every edge; no scheduler needed on the free tier.
- **Status:** `[ADOPTED]`

### AD-11 — Telemetry
- **Binds:** `E01`, `E03`, `E04`, `E06`
- **Prevents:** OKRs and counter-metrics that nobody can measure.
- **Rule:** One `events` table (`student_id`, `name`, `props jsonb`, `occurred_at`). Inserted by server code only (SECURITY DEFINER `log_event()` stamping `auth.uid()`); no Student SELECT. `props` never contain name or email. Owned by `E01` story 1.5. Fixed catalogue (additions require a Spine update):

  | Event | Emitted by | Serves |
  | :--- | :--- | :--- |
  | `student_created` | `E01` | `OKR-2` denominator |
  | `onboarding_started` | `E01` | onboarding drop-off guard |
  | `diagnostic_started` | `E01` | onboarding drop-off guard |
  | `diagnostic_completed` | `E01` | `OKR-2`, drop-off guard |
  | `diagnostic_skipped` | `E01` | `OKR-2` funnel |
  | `practice_item_opened` | `E03` | shallow completion guard |
  | `practice_attempt_completed` (`active_seconds`) | `E03` | `OKR-1`, `OKR-2`, `OKR-3`, shallow completion guard |
  | `mock_started` | `E04` | `OKR-1` |
  | `mock_finalized` | `E04` | `OKR-1` |
  | `weak_topic_flagged` | `E04` | `OKR-3` denominator |
  | `ai_question_asked` | `E06` | engagement only (no OKR, A13) |
- **Why:** A Postgres table keeps telemetry at \$0 and inside the same RLS/deletion model (A15).
- **Status:** `[ADOPTED]`

### AD-12 — UI Uniformity
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Screens drifting into custom styles, mixed component libraries, and chart version conflicts.
- **Rule:** Every screen composes only shadcn/ui components installed through the shadcn MCP plus theme tokens. Custom pieces (StreakCalendar, MockTimer, code view, chat panel) are built from shadcn primitives and tokens. No other UI component libraries. Charts only via the shadcn chart component (Recharts version pinned by the shadcn registry). Design source: the project DESIGN.md in [`_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/`](../../ux-designs/ux-prepflow-2026-12-05/); every UI story cites it.
- **Why:** One visual system, enforceable by checking imports.
- **Status:** `[ADOPTED]`

### AD-13 — Streak Day and Timezone
- **Binds:** `E01`, `E03`, `E04`, `E05`
- **Prevents:** Streaks that change when the Student travels or the server's timezone differs, and recomputed history.
- **Rule:** `students.timezone` is stored once at onboarding (browser IANA zone, fallback `Asia/Kolkata`) and changed only in settings. Each attempt stores the Student's timezone at write time. A streak day is the local date of a completed attempt — PracticeAttempt completed, MockAttempt `submitted`, or `expired` with ≥ 1 answer — in that stored zone. Past days are never recomputed. Computed server-side. A `paused` Student's streak is frozen.
- **Why:** Deterministic, tamper-proof and stable over time.
- **Status:** `[ADOPTED]`

### AD-14 — Student Data Lifecycle
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Orphaned records after account deletion and retention beyond what A9 allows (India DPDP Act 2023).
- **Rule:** Every Student-owned table references `students(id) ON DELETE CASCADE`; `students` references `auth.users ON DELETE CASCADE`. Account deletion (`E01` story 1.4) deletes the auth user via the admin module. `audit_events` keep only a hashed student id after deletion. AI chat prompts are retained ≤ 30 days. Rate-limit counters are purged.
- **Why:** One delete cascades through all six modules; no per-module cleanup code.
- **Status:** `[ADOPTED]`

### AD-15 — Content Sourcing
- **Binds:** `E01`, `E02`, `E03`, `E04`
- **Prevents:** Copyright/ToS takedown risk from copied problem text.
- **Rule:** Striver's A-Z Sheet, `prepinsta.com` and LeetCode are structural references only (topic order, difficulty bands). No copying of problem text, solutions or question banks. Seed content is original or openly licensed. `TopicModule`, `PracticeItem` and mock question rows carry `source` and `license`. The taxonomy and diagnostic item set are seeded by `E01` story 1.3; mock templates by `E04` story 4.1.
- **Why:** A6; makes provenance checkable per row.
- **Status:** `[ADOPTED]`

## Consistency conventions
| Concern | Convention |
| :--- | :--- |
| **Entity & Table Naming** | `snake_case` plural in Postgres (`practice_attempts`, `mock_attempts`); `PascalCase` in TypeScript |
| **Primary Keys** | `uuid` (`gen_random_uuid()`) for student records; stable `text` slugs/IDs for canonical `TopicModule` / `PracticeItem` |
| **Timestamps** | `timestamptz` in UTC; local dates only per `AD-13` |
| **API / Action Responses** | Typed `{ ok: true, data }` or `{ ok: false, error: { code, message } }` envelope; never report success before the write commits (`INV-1`) |
| **Idempotency** | Every submit carries a client idempotency key (`AD-8`) |
| **Environment Secrets** | Never prefixed `NEXT_PUBLIC_` for `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY`; service role only in `src/lib/supabase/admin.ts` (`AD-8`) |

## Stack
Rows without a version are pinned to the exact version at first install (story 1.1) and recorded in `package.json`.

| Name | Version | Purpose |
| :--- | :--- | :--- |
| **Next.js (App Router + TypeScript)** | `16.5.0` | Full-stack web app, SSR, route handlers / Server Actions, `proxy.ts` |
| **Tailwind CSS** | v4; exact version pinned at first install (story 1.1) and recorded in `package.json` | Utility-first styling for `shadcn/ui` |
| **shadcn/ui (via `shadcn` MCP)** | CLI / MCP; components pinned by the registry at install | Accessible UI components & chart wrappers (`AD-12`) |
| **Recharts** | via the shadcn chart registry (version it pins) | **Trajectory graph** & **Progress graph** |
| **Supabase (`@supabase/supabase-js` / `@supabase/ssr`)** | `2.120.0` / `0.12.7` | Free-tier PostgreSQL DB, Auth, and RLS |
| **Google Gen AI SDK (`@google/genai`)** | exact version pinned at first install (story 1.1) and recorded in `package.json` | Server-side Google AI Studio (Gemini free tier) client |
| **Node.js** | `22+` | Runtime required by `@google/genai` and Next.js |

## Structural seed and operations
- **Hosting & Cost Envelope:** Vercel Hobby + Supabase Free (50,000 MAUs, 500 MB Postgres) + Google AI Studio free tier (`AD-5`) + free-tier transactional email (custom SMTP). Total fixed infra cost: **\$0/month** for the MVP/pilot, under the conditions below.
- **Operations risks:**

  | Risk | Condition / mitigation |
  | :--- | :--- |
  | Supabase built-in mailer allows only a few emails per hour | Custom SMTP via a free-tier transactional email provider (story 1.1 person step, A10) |
  | Supabase free projects pause after inactivity | Accepted for the pilot; revisit when the pilot cannot tolerate pauses (A10). App shows an error state, never fake success |
  | 500 MB database cap | Monitor DB size; on any write failure return `ok: false` and never show optimistic success (`INV-1`); 30-day prompt retention (`AD-14`) |
  | Vercel Hobby is non-commercial only | Accepted while PrepFlow is a non-commercial pilot; revisit before any monetization (A10) |
  | Gemini free tier may use inputs to improve Google products | No name/email in prompts, privacy notice in chat (`AD-5`) |

- **Directory Scaffold:**
  ```text
  src/
    proxy.ts              # Next.js 16 proxy; calls updateSession()
    app/                  # App Router pages, route handlers (/api/ai/chat, /api/mocks/...)
    components/ui/        # shadcn/ui components installed via shadcn MCP
    components/charts/    # TrajectoryGraph, ProgressGraph, StreakCalendar (shadcn chart + primitives)
    modules/              # onboarding, roadmap, practice, mocks, readiness, ai-tutor
    lib/supabase/         # client.ts, server.ts, proxy.ts (updateSession), admin.ts (service role, AD-8)
    lib/adapters/         # gemini.ts, code-runner.ts (stub in v1)
  supabase/
    migrations/           # SQL schema + RLS policies + triggers
    seed/                 # original/openly licensed TopicModules, PracticeItems, diagnostic and mock items (AD-15)
  ```
- **Data model** (extends the PRD ERD; PRD relation labels kept):
  ```mermaid
  erDiagram
      Student ||--o{ TargetGoal : sets
      TargetGoal ||--|| Roadmap : generates
      Roadmap ||--o{ RoadmapItem : includes
      TopicModule ||--o{ RoadmapItem : "placed as"
      TopicModule ||--o{ PracticeItem : contains
      Student ||--o{ PracticeAttempt : records
      PracticeItem ||--o{ PracticeAttempt : receives
      Student ||--o{ MockAttempt : takes
      MockAssessment ||--o{ MockAttempt : instantiates
      MockAttempt ||--o{ WeakTopicFlag : raises
      TopicModule ||--o{ WeakTopicFlag : "flagged as"
      Student ||--|| ReadinessScore : owns
      ReadinessScore ||--o{ ReadinessSnapshot : "history of"
  ```
  - **RoadmapItem** — per-student topic progress: `roadmap_id`, `topic_module_id`, `position`, `status` (`locked` | `available` | `mastered`), `priority_source` (`diagnostic` | `mock_weak` | `self_rating` | `default`). State lives here, not on the shared `TopicModule`.
  - **WeakTopicFlag** — `student_id`, `topic_module_id`, `source_mock_attempt_id`, `flagged_at`, `resolved_at`. `E04` creates flags from finalized MockAttempts and calls `roadmap.enqueueRecovery(flag)` (A4), which is idempotent per open (student, topic) flag, reopens a completed Roadmap and inserts the module if missing. Makes `OKR-3` measurable.
  - **ReadinessSnapshot** — one row per recomputation (`AD-9`); 1:N history behind the Trajectory graph.
  - **TargetGoal** — at most one `active` per Student (partial unique index); target date must be after today; `active → expired` when the date passes (checked on read).
  - **Student** — `status` `onboarding` → `active` ⇄ `paused`. While paused: streak frozen (`AD-13`), ReadinessScore `stale` (`AD-9`).
  - **Diagnostic** — PracticeAttempts with `source = 'diagnostic'` (A1); self-ratings from the skip path are a skill profile that only orders the Roadmap.
  - **Archived PracticeItems / retired MockAssessments** — soft-deleted (`archived_at` / `retired_at`), hidden from new work; their attempts still count.

## Contract index
| Contract | Status | Owning Epic | Canonical Path |
| :--- | :--- | :--- | :--- |
| Student & Goal Profile | Pending `bmad-architecture` | `E01` | `_bmad-output/planning-artifacts/contracts/epic-1-contract.md` |
| Roadmap & Topic Taxonomy | Pending `bmad-architecture` | `E02` | `_bmad-output/planning-artifacts/contracts/epic-2-contract.md` |
| Practice Attempt & Runner Seam | Pending `bmad-architecture` | `E03` | `_bmad-output/planning-artifacts/contracts/epic-3-contract.md` |
| Mock Session & Weak-Topic Event | Pending `bmad-architecture` | `E04` | `_bmad-output/planning-artifacts/contracts/epic-4-contract.md` |
| Readiness, Streak & Graph Series | Pending `bmad-architecture` | `E05` | `_bmad-output/planning-artifacts/contracts/epic-5-contract.md` |
| AI Tutor Chat & Rate-Limit Contract | Pending `bmad-architecture` | `E06` | `_bmad-output/planning-artifacts/contracts/epic-6-contract.md` |

## Capability map
Derived from the AD **Binds** lines; when they disagree, the Binds line wins.

| Epic | Capability | Module Location | Governing ADs |
| :--- | :--- | :--- | :--- |
| `E01` | `CAP-1` Auth, Onboarding & Diagnostic | `src/modules/onboarding/` | `AD-1`, `AD-2`, `AD-6`, `AD-7`, `AD-8`, `AD-9`, `AD-11`, `AD-12`, `AD-13`, `AD-14`, `AD-15` |
| `E02` | `CAP-2` Adaptive Placement Roadmap | `src/modules/roadmap/` | `AD-1`, `AD-2`, `AD-6`, `AD-7`, `AD-8`, `AD-12`, `AD-14`, `AD-15` |
| `E03` | `CAP-3` Guided Practice Workspace | `src/modules/practice/` | `AD-1`, `AD-2`, `AD-3`, `AD-6`, `AD-7`, `AD-8`, `AD-9`, `AD-11`, `AD-12`, `AD-13`, `AD-14`, `AD-15` |
| `E04` | `CAP-4` Timed Mock & Gap Detection | `src/modules/mocks/` | `AD-1`, `AD-2`, `AD-3`, `AD-4`, `AD-5`, `AD-6`, `AD-7`, `AD-8`, `AD-9`, `AD-10`, `AD-11`, `AD-12`, `AD-13`, `AD-14`, `AD-15` |
| `E05` | `CAP-5` Readiness, Streak, Trajectory & Progress Graphs | `src/modules/readiness/` | `AD-1`, `AD-2`, `AD-3`, `AD-6`, `AD-7`, `AD-8`, `AD-9`, `AD-12`, `AD-13`, `AD-14` |
| `E06` | `CAP-6` AI Prep Help Chatbot | `src/modules/ai-tutor/` | `AD-1`, `AD-2`, `AD-5`, `AD-7`, `AD-8`, `AD-11`, `AD-12`, `AD-14` |

## Explicitly deferred decisions
| Deferred Item | Owning Epic | Revisit Trigger |
| :--- | :--- | :--- |
| Exact PostgreSQL table columns & indexes | Each `bmad-architecture` (`E01`–`E06`) | At each epic's `bmad-architecture` inception |
| `ReadinessScore` weights and Trajectory pacing weights (inputs fixed by `AD-9`) | `E05` | `E05` inception |
| ~~`OQ-ARCH-1` Code execution sandbox (Piston vs. Judge0 CE vs. self-check v1)~~ — **resolved by A7:** self-check in v1, `code-runner.ts` stays a stub | `E03` | Revisit only if live code execution is requested after v1 |

## Open questions
None open.
