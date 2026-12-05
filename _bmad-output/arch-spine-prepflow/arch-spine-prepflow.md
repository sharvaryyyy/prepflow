---
title: "PrepFlow — Architecture Spine"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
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
- [Invariants and decisions](#invariants-and-decisions)
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Contract index](#contract-index)
- [Capability map](#capability-map)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)

## Context and inherited invariants
This Architecture Spine governs all epics (`E01`–`E06`) defined in the finalized [PrepFlow Initiative PRD](../prd-prepflow/prd-prepflow.md).

- **Inherited OKRs:**
  - `OKR-1 — Weekly Prep Consistency`: Passable ≥ 35%, Good ≥ 55% weekly active students with ≥ 4 study days/week.
  - `OKR-2 — Diagnostic-to-Practice Activation`: Passable ≥ 60%, Good ≥ 75% signups completing diagnostic + first practice item within 24h.
  - `OKR-3 — Weak-Topic Recovery Rate`: Passable ≥ 40%, Good ≥ 60% mock-flagged weak topics practiced within 7 days.
- **Inherited Invariants:**
  - `INV-1 — Progress Durability`
  - `INV-2 — Readiness Traceability`
  - `INV-3 — Student Data Isolation`
  - `INV-4 — Timed Mock Integrity`
  - `INV-5 — AI Key & Free-Tier Quota Protection`
- **Inherited Shared Nouns:** `Student`, `TargetGoal`, `Roadmap`, `TopicModule`, `PracticeItem`, `PracticeAttempt`, `MockAssessment`, `MockAttempt`, `ReadinessScore`.

## Coupling radar
Sweeping `Saved for this epic` notes across `E01`–`E06` surfaces four cross-cutting rails:
1. **Unified Auth & Row-Level Isolation (`E01`–`E06`):** Every epic reads/writes student-owned records; Supabase Auth JWT + Postgres Row-Level Security (RLS) enforces `INV-3` once at the database boundary.
2. **Content Hierarchy (`E02`, `E03`, `E04`, `E05`):** Striver's A-Z Sheet (DSA) + `prepinsta.com` (Aptitude/Core CS) + LeetCode difficulty/status tags require a shared `TopicModule → PracticeItem` taxonomy so roadmaps, practice, mocks, and progress graphs aggregate on identical IDs.
3. **Attempt Event Stream (`E03`, `E04`, `E05`):** Both `PracticeAttempt` and `MockAttempt` drive `ReadinessScore`, **Daily Streak**, **Trajectory graph**, and **Progress graph** (`INV-1`, `INV-2`).
4. **Server-Side AI Proxy & Quota Guard (`E06`, `E03`):** Google AI Studio free-tier RPM/RPD limits require centralized server-side proxying and per-student rate limiting (`INV-5`).

## Design paradigm and boundaries
**Paradigm:** **Modular Monolith** in Next.js (App Router, TypeScript) backed by Supabase (PostgreSQL + Auth).

- **Presentation & UI (`src/components/`, `src/app/`):** Built with `shadcn/ui` (via `shadcn` MCP), Tailwind CSS, and Recharts (`shadcn/ui` Charts) for the Daily Streak calendar, Trajectory graph, and Progress graph.
- **Domain Modules (`src/modules/`):** Cohesive server modules (`onboarding`, `roadmap`, `practice`, `mocks`, `readiness`, `ai-tutor`) communicating through typed TypeScript service interfaces—no direct cross-module table mutations outside owning module functions.
- **Data & Auth Layer (`Supabase Postgres + Auth`):** Single source of truth with RLS policies keyed on `auth.uid()`.
- **External Adapters (`src/lib/adapters/`):** Thin wrappers for Google AI Studio (`@google/genai`) and the future/optional Code Execution Sandbox.

```mermaid
flowchart TD
    UI[Next.js App Router + shadcn/ui] --> Auth[Supabase SSR Auth Middleware]
    Auth --> Mod[Domain Modules: onboarding / roadmap / practice / mocks / readiness / ai-tutor]
    Mod --> DB[(Supabase PostgreSQL + RLS)]
    Mod --> AI[Google AI Studio Adapter - @google/genai]
    Mod --> Runner[Code Sandbox Adapter - optional/deferred]
    Mod --> Tel[Telemetry / Event Logger]
```

## AI and probabilistic boundaries
- **Deterministic ownership:** Auth, `ReadinessScore` math, **Daily Streak** calculation, **Trajectory graph** pace math, **MockAssessment** server timers (`INV-4`), and database commits (`INV-1`) are 100% deterministic—never delegated to an LLM.
- **Probabilistic boundary (`E06`):** `@google/genai` is used strictly for student Q&A, concept explanations, and Socratic problem hints. Model ID (e.g., `gemini-2.5-flash`) is read from environment/config, never hardcoded as a snapshot.
- **Grounding & Isolation:** Prompt context is assembled server-side from the authenticated student's current `TopicModule` or `PracticeItem` only (`INV-3`).
- **Free-tier circuit breakers (`INV-5`):**
  - Per-student rate limit (e.g., max requests/minute and daily cap stored in DB/memory).
  - Max token/output cap per response.
  - Graceful fallback message when Google AI Studio free-tier quota is hit (directing student to hints/solutions without breaking `E03` practice).

## Invariants and decisions

### AD-1 — Modular Monolith on Next.js App Router
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Premature microservices, CORS/auth-token duplication, and separate deployment overhead.
- **Rule:** Ship one Next.js (App Router, TypeScript) application with server modules under `src/modules/<domain>/`.
- **Why:** Minimizes latency (`OKR-2` activation) and operational cost for a free-tier student platform. `[ADOPTED]`

### AD-2 — Supabase Auth + PostgreSQL with Row-Level Security
- **Binds:** all (`E01`–`E06`)
- **Prevents:** Custom auth/session bugs, webhook sync drift, and cross-student data leaks (`INV-3`).
- **Rule:** Use Supabase Auth (`@supabase/ssr` + `@supabase/supabase-js`) for email/OAuth login and enforce `auth.uid() = student_id` via PostgreSQL RLS on every student-owned table.
- **Why:** Free tier (50,000 MAUs), zero-maintenance integration, and DB-enforced tenant isolation (`INV-3`). `[ADOPTED]`

### AD-3 — Server-Derived Readiness, Streak, and Trajectory Calculations
- **Binds:** `E03`, `E04`, `E05`
- **Prevents:** Client-tampered streaks, stale/divergent readiness scores (`INV-2`), and inconsistent graphs.
- **Rule:** Compute `ReadinessScore`, **Daily Streak**, **Trajectory graph**, and **Progress graph** series on the server solely from persisted `PracticeAttempt` and `MockAttempt` rows (`INV-1`, `INV-2`).

### AD-4 — Server-Authoritative Mock Timer
- **Binds:** `E04`
- **Prevents:** Client clock manipulation and late submissions bypassing `INV-4`.
- **Rule:** Record `started_at` and `expires_at` on `MockAttempt` in PostgreSQL on mock start; reject or auto-finalize any submission received after `expires_at`.

### AD-5 — Server-Proxied Google AI Studio Free-Tier Gateway
- **Binds:** `E06`
- **Prevents:** Client API key exposure and unthrottled free-tier quota exhaustion (`INV-5`).
- **Rule:** Call `@google/genai` exclusively from Next.js server routes/actions using `process.env.GEMINI_API_KEY`, gated by per-student rate limits. `[ADOPTED]`

### AD-6 — Shared Content Taxonomy Across DSA, Core CS, and Aptitude
- **Binds:** `E02`, `E03`, `E04`, `E05`
- **Prevents:** Orphaned mock tags or practice items that fail to update roadmap milestones and progress graphs.
- **Rule:** Every `PracticeItem` and `MockAssessment` question references a canonical `TopicModule` ID and difficulty tier (`easy`, `medium`, `hard`).

## Consistency conventions
| Concern | Convention |
| :--- | :--- |
| **Entity & Table Naming** | `snake_case` plural in Postgres (`practice_attempts`, `mock_attempts`); `PascalCase` in TypeScript |
| **Primary Keys** | `uuid` (`gen_random_uuid()`) for student records; stable `text` slugs/IDs for canonical `TopicModule` / `PracticeItem` |
| **Timestamps** | `timestamptz` in UTC; streak day boundaries normalized to student's configured timezone (default `Asia/Kolkata` or browser IANA tz) |
| **API / Action Responses** | Typed `{ ok: true, data }` or `{ ok: false, error: { code, message } }` envelope |
| **UI Components** | `shadcn/ui` primitives via `shadcn` MCP + Recharts for Trajectory & Progress graphs |
| **Environment Secrets** | Never prefixed `NEXT_PUBLIC_` for `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` |

## Stack
| Name | Version | Purpose |
| :--- | :--- | :--- |
| **Next.js (App Router + TypeScript)** | `16.5.0` | Full-stack web app, SSR, API routes / Server Actions |
| **Tailwind CSS** | `latest` (v4+) | Utility-first styling for `shadcn/ui` |
| **shadcn/ui (via `shadcn` MCP)** | CLI / MCP | Accessible UI components & Chart wrappers |
| **Recharts** | `latest` | **Trajectory graph** & **Progress graph** visualizations |
| **Supabase (`@supabase/supabase-js` / `@supabase/ssr`)** | `2.120.0` / `0.12.7` | Free-tier PostgreSQL DB, Auth, and RLS |
| **Google Gen AI SDK (`@google/genai`)** | `latest` | Server-side Google AI Studio (Gemini free tier) client |
| **Node.js** | `22+` | Runtime required by `@google/genai` and Next.js |

## Structural seed and operations
- **Hosting & Cost Envelope:** Vercel Hobby (free tier) + Supabase Free Tier (50,000 MAUs, 500 MB Postgres) + Google AI Studio Free Tier (RPM/RPD capped via `AD-5`). Total fixed infra cost: **\$0/month** for MVP/pilot.
- **Directory Scaffold:**
  ```text
  src/
    app/                  # Next.js App Router pages & API routes (/api/ai/chat, /api/mocks/...)
    components/ui/        # shadcn/ui components installed via shadcn MCP
    components/charts/    # TrajectoryGraph, ProgressGraph, StreakCalendar
    modules/              # Domain logic (onboarding, roadmap, practice, mocks, readiness, ai-tutor)
    lib/supabase/         # client.ts, server.ts, middleware.ts
    lib/adapters/         # gemini.ts, code-runner.ts
  supabase/
    migrations/           # SQL schema + RLS policies
    seed/                 # Curated Striver A-Z + PrepInsta-style TopicModules & PracticeItems
  ```
- **Core Entity ERD:**
  ```mermaid
  erDiagram
      Student ||--o{ TargetGoal : sets
      TargetGoal ||--|| Roadmap : generates
      Roadmap ||--o{ TopicModule : orders
      TopicModule ||--o{ PracticeItem : contains
      Student ||--o{ PracticeAttempt : records
      PracticeItem ||--o{ PracticeAttempt : receives
      Student ||--o{ MockAttempt : takes
      MockAssessment ||--o{ MockAttempt : instantiates
      Student ||--|| ReadinessScore : owns
  ```

## Contract index
| Contract | Status | Owning Epic | Canonical Path |
| :--- | :--- | :--- | :--- |
| Student & Goal Profile | Pending `arch-epic` | `E01` | `_bmad-output/epic-01-onboarding/contract.md` |
| Roadmap & Topic Taxonomy | Pending `arch-epic` | `E02` | `_bmad-output/epic-02-roadmap/contract.md` |
| Practice Attempt & Runner Seam | Pending `arch-epic` | `E03` | `_bmad-output/epic-03-practice/contract.md` |
| Mock Session & Weak-Topic Event | Pending `arch-epic` | `E04` | `_bmad-output/epic-04-mocks/contract.md` |
| Readiness, Streak & Graph Series | Pending `arch-epic` | `E05` | `_bmad-output/epic-05-readiness/contract.md` |
| AI Tutor Chat & Rate-Limit Contract | Pending `arch-epic` | `E06` | `_bmad-output/epic-06-ai-tutor/contract.md` |

## Capability map
| Epic | Capability | Module Location | Governing ADs |
| :--- | :--- | :--- | :--- |
| `E01` | `CAP-1` Auth, Onboarding & Diagnostic | `src/modules/onboarding/` | `AD-1`, `AD-2` |
| `E02` | `CAP-2` Adaptive Placement Roadmap | `src/modules/roadmap/` | `AD-1`, `AD-2`, `AD-6` |
| `E03` | `CAP-3` Guided Practice Workspace | `src/modules/practice/` | `AD-1`, `AD-2`, `AD-3`, `AD-6` |
| `E04` | `CAP-4` Timed Mock & Gap Detection | `src/modules/mocks/` | `AD-1`, `AD-2`, `AD-4`, `AD-6` |
| `E05` | `CAP-5` Readiness, Streak, Trajectory & Progress Graphs | `src/modules/readiness/` | `AD-1`, `AD-2`, `AD-3` |
| `E06` | `CAP-6` AI Prep Help Chatbot | `src/modules/ai-tutor/` | `AD-1`, `AD-2`, `AD-5` |

## Explicitly deferred decisions
| Deferred Item | Owning Epic | Revisit Trigger |
| :--- | :--- | :--- |
| Exact PostgreSQL table columns & indexes | Each `arch-epic` (`E01`–`E06`) | At each epic's `arch-epic` inception |
| Exact `ReadinessScore` & Trajectory pacing formula weights | `E05` | `E05` inception |
| Code execution sandbox vendor (Piston vs. Judge0 CE vs. self-check v1) | `E03` | `E03` inception (see `OQ-ARCH-1`) |

## Open questions
- **OQ-ARCH-1 — Code Execution in `E03`:** Should v1 run live user code via a free-tier sandbox (e.g., Piston) or start with guided self-check + MCQs while keeping the `code-runner.ts` adapter ready? (Owner: User, needed by `E03` inception.)
