---
title: "PrepFlow — Initiative PRD"
template: prd
label: "Initiative PRD"
version: 1.5.0
status: final
created: "2026-12-05"
updated: "2026-12-05"
---

# PrepFlow — Initiative PRD

## Table of Contents
- [Problem and users](#problem-and-users)
- [OKRs](#okrs)
- [Scope and non-goals](#scope-and-non-goals)
- [Invariants](#invariants)
- [Shared nouns and seams](#shared-nouns-and-seams)
- [Journeys](#journeys)
- [Capabilities Matrix](#capabilities-matrix)
- [Epic map](#epic-map)
- [Deferred decisions and risks](#deferred-decisions-and-risks)

## Problem and users
This PRD governs the initial release of **PrepFlow** for product, architecture, and engineering execution.

Students preparing for campus and off-campus placements scatter their effort across disconnected coding platforms, video playlists, PDFs, and personal spreadsheets. Without a single structured roadmap, clear readiness signals, or targeted weak-area recovery, students lose momentum, over-practice familiar topics, and enter interviews without knowing where they stand.

- **Primary user:** `[ASSUMPTION: Pre-final and final-year CS/IT undergraduates preparing for software engineering and tech-adjacent placement drives.]` Their core job is to turn limited daily study hours into measurable interview readiness across DSA, CS fundamentals, and aptitude.
- **Secondary user:** `[ASSUMPTION: Early-career graduates (0–1 years) re-preparing for off-campus tech roles.]`
- **Non-users (for v1):** `[ASSUMPTION: Experienced lateral switchers (3+ years), non-tech/government exam aspirants, and college Training & Placement Officers (TPOs) managing cohorts.]`

## OKRs
- **Objective 1:** Help students build consistent, structured placement preparation habits.
- **Objective 2:** Measurably improve student readiness across core placement topics before interviews.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured & Cadence | Epics |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OKR-1 — Weekly Prep Consistency** | % of weekly active students completing ≥ 4 study days/week | N/A (new) | `[ASSUMPTION: 35%]` | `[ASSUMPTION: 55%]` | `[ASSUMPTION: 75%]` | Event telemetry (`PracticeAttempt` / `MockAttempt` timestamps), read weekly | E02, E03, E05 |
| **OKR-2 — Diagnostic-to-Practice Activation** | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | `[ASSUMPTION: 60%]` | `[ASSUMPTION: 75%]` | `[ASSUMPTION: 90%]` | Funnel analytics (`Student` created → first `PracticeAttempt`), read weekly | E01, E03 |
| **OKR-3 — Weak-Topic Recovery Rate** | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | `[ASSUMPTION: 40%]` | `[ASSUMPTION: 60%]` | `[ASSUMPTION: 80%]` | `MockAttempt` weak-tag to `PracticeAttempt` join, read bi-weekly | E03, E04, E05 |

**Counter-metrics:**
- **Shallow completion guard (for OKR-1):** Median active time per completed `PracticeItem` must remain ≥ 3 minutes so streak chasing does not degrade into click-throughs.
- **Onboarding drop-off guard (for OKR-2):** Diagnostic completion rate must remain ≥ 70% of started onboardings so initial calibration does not become a barrier.

## Scope and non-goals
**In now (v1):**
- Student authentication and login (`email/password` and OAuth) with persistent personal preparation workspace.
- Web-first responsive application (UI built with `shadcn/ui` via `shadcn` MCP) for student onboarding, target-role selection, and baseline diagnostic.
- Personalized, milestone-based learning `Roadmap` (modeled on Striver's A-Z Sheet for DSA and `prepinsta.com` for Aptitude/Core CS) covering `[ASSUMPTION: DSA, Core CS (OS, DBMS, CN, OOP), and Quantitative/Logical/Verbal Aptitude]`.
- Interactive `PracticeItem` workspace (modeled on LeetCode problem difficulty/status tracking) with curated problem sets, hints/solutions, and completion tracking.
- Timed `MockAssessment` runner (modeled on `prepinsta.com` company-patterned & topic-level tests) with topic-level scoring and automatic weak-topic recommendations.
- Readiness & analytics dashboard featuring **Daily Streak**, **Trajectory graph** (actual vs. target pace toward placement date), and **Progress graph** (topic & difficulty completion).
- **AI Help Chatbot** powered by **Google AI Studio API (free tier)** for concept explanations, problem hints, and placement prep guidance.

**Later (post-v1, with triggers):**
- **AI resume & behavioral interview feedback** — bring in once v1 retention (`OKR-1`) hits Good.
- **Peer mock interviews & study rooms** — bring in once weekly active student density supports live matching.
- **College TPO / cohort analytics portal** — bring in when campus pilot partners request batch reporting.
- **Native mobile app** — bring in if > 40% of v1 traffic is mobile web with offline practice demand.

**Never:**
- Recruiter job board or hiring marketplace (PrepFlow is a student preparation platform, not a job portal).
- Live proctored university/employer examination software.
- Paid 1:1 human tutoring marketplace.

## Invariants
- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted PracticeAttempt and MockAttempt before returning a completion confirmation to the Student.
- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute every ReadinessScore solely from recorded PracticeAttempts and MockAttempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.
- **INV-4 — Timed Mock Integrity:** WHILE a MockAssessment is active, the PrepFlow platform shall enforce the configured time limit on the server and lock submissions upon expiry.
- **INV-5 — AI Key & Free-Tier Quota Protection:** The PrepFlow platform shall proxy all Google AI Studio API requests through the server and enforce per-student rate limits within free-tier quotas.

## Shared nouns and seams
| Noun | Definition | Major States | System of Record |
| :--- | :--- | :--- | :--- |
| **Student** | Registered learner preparing for placements | `onboarding`, `active`, `paused` | PrepFlow Core DB |
| **TargetGoal** | Chosen role track, target companies/tier, and target date | `draft`, `active`, `achieved` | PrepFlow Core DB |
| **Roadmap** | Ordered sequence of `TopicModule` milestones for a `TargetGoal` | `generated`, `in_progress`, `completed` | PrepFlow Core DB |
| **TopicModule** | Subject unit (e.g., Arrays, DBMS Normalization) | `locked`, `available`, `mastered` | PrepFlow Content Store |
| **PracticeItem** | Single coding, MCQ, or concept exercise | `published`, `archived` | PrepFlow Content Store |
| **PracticeAttempt** | Student submission or completion record on a `PracticeItem` | `started`, `completed`, `needs_review` | PrepFlow Core DB |
| **MockAssessment** | Timed multi-topic evaluation template | `draft`, `published`, `retired` | PrepFlow Content Store |
| **MockAttempt** | Timed student session and scored result on a `MockAssessment` | `in_progress`, `submitted`, `expired` | PrepFlow Core DB |
| **ReadinessScore** | Calculated 0–100 preparedness index across topics | `uncalibrated`, `current`, `stale` | PrepFlow Analytics/Core |

```mermaid
erDiagram
    Student ||--o{ TargetGoal : sets
    TargetGoal ||--|| Roadmap : generates
    Roadmap ||--o{ TopicModule : includes
    TopicModule ||--o{ PracticeItem : contains
    Student ||--o{ PracticeAttempt : records
    PracticeItem ||--o{ PracticeAttempt : receives
    Student ||--o{ MockAttempt : takes
    MockAssessment ||--o{ MockAttempt : instantiates
    Student ||--|| ReadinessScore : owns
```

**External Seams:**
| Seam | What Crosses | Owner |
| :--- | :--- | :--- |
| **Identity / Auth Provider** | OAuth/JWT identity tokens, verified email | `[ASSUMPTION: Managed Auth (e.g., Clerk/Auth0/Supabase Auth)]` |
| **Code Execution Sandbox** | `[ASSUMPTION: Student code + test cases → pass/fail + runtime]` | `[ASSUMPTION: Sandboxed Runner (e.g., Judge0 / Piston)]` |
| **Google AI Studio (Gemini API)** | Rate-limited student help prompts & topic context → AI explanations/hints (free tier) | Google / PrepFlow Server Proxy |
| **Product Telemetry** | Anonymized funnel & engagement events for `OKR-1..3` | PrepFlow Telemetry Pipeline |

```mermaid
flowchart LR
    S[Student Browser] --> API[PrepFlow Core API]
    API <--> Auth[Auth Provider]
    API <--> DB[(PrepFlow Core DB)]
    API <--> Runner[Code Execution Sandbox]
    API <--> AI[Google AI Studio Free Tier]
    API --> Tel[Telemetry Pipeline]
```

## Journeys
### UJ-1 — Diagnostic to Daily Plan
- **Persona:** Aarav, pre-final-year CS student starting placement prep 6 months before drives.
- **Start:** Signs up on PrepFlow with no structured plan.
- **Outcome:** Leaves session 1 with a calibrated `Roadmap`, one completed `PracticeItem`, and an initial `ReadinessScore`.
- **Flow:**
  1. Sign up and set `TargetGoal` (role + target date) — **E01**
  2. Complete 10-minute baseline diagnostic — **E01**
  3. Receive generated `Roadmap` prioritized by diagnostic gaps — **E02**
  4. Complete first recommended `PracticeItem` in the workspace — **E03**
  5. View updated `ReadinessScore` and day-1 streak — **E05**

### UJ-2 — Mock Assessment & Weak-Topic Recovery
- **Persona:** Priya, final-year student 4 weeks away from campus interviews.
- **Start:** Wants to test readiness under time pressure.
- **Outcome:** Completes a timed `MockAssessment`, sees topic-by-topic breakdown, and gets weak topics queued into her active `Roadmap`.
- **Flow:**
  1. Launch timed `MockAssessment` — **E04**
  2. Submit (or auto-lock on expiry) and view topic score breakdown — **E04**
  3. Review flagged weak `TopicModule` recommendations — **E04 / E02**
  4. Complete targeted recovery `PracticeItem`s — **E03**
  5. Verify `ReadinessScore` recovery on dashboard — **E05**

```mermaid
flowchart LR
    A[Signup & TargetGoal - E01] --> B[Baseline Diagnostic - E01]
    B --> C[Generated Roadmap - E02]
    C --> D[Daily PracticeItem - E03]
    D --> E[Readiness & Streaks - E05]
    E --> F{Weekly Check}
    F -->|Continue Plan| D
    F -->|Test Under Pressure| G[Timed MockAssessment - E04]
    G --> H[Weak Topics Flagged - E04]
    H --> C
```

## Capabilities Matrix
| ID | Capability | Owning Epics | OKRs Moved |
| :--- | :--- | :--- | :--- |
| **CAP-1 — Goal & Baseline Calibration** | Capture student career goal, timeline, and baseline skill diagnostic | E01 | OKR-2 |
| **CAP-2 — Adaptive Placement Roadmap** | Organize learning into ordered topic milestones tailored to goal & gaps | E02 | OKR-1, OKR-3 |
| **CAP-3 — Guided Practice Workspace** | Deliver coding, CS, and aptitude problems with hints and attempt history | E03 | OKR-1, OKR-2, OKR-3 |
| **CAP-4 — Timed Mock & Gap Detection** | Run timed assessments and surface weak-topic recovery actions | E04 | OKR-3 |
| **CAP-5 — Readiness & Habit Tracking** | Compute readiness index, track streaks, and visualize progress | E05 | OKR-1, OKR-3 |
| **CAP-6 — AI Prep Help Chatbot** | Answer student prep doubts and give hints using Google AI Studio free tier | E06 | OKR-1, OKR-2 |

## Epic map
### E01: Student Onboarding & Diagnostic
- **Owns:** `CAP-1`
- **Delivers:** Student authentication/login, `TargetGoal` capture, and baseline skill diagnostic for new `Student`s.
- **Verifiable outcome:** A new student logs in, completes onboarding, and receives an initial `ReadinessScore` baseline and skill profile.
- **Moves:** `OKR-2`
- **Needs from others:** Auth seam.
- `Saved for this epic:` Auth and login (email/OAuth); `[ASSUMPTION: Keep diagnostic under 10 minutes to protect onboarding completion.]`

### E02: Structured Learning Roadmaps
- **Owns:** `CAP-2`
- **Delivers:** Milestone-based `Roadmap` of `TopicModule`s tailored to `TargetGoal` and diagnostic/mock gaps.
- **Verifiable outcome:** A student sees an ordered, trackable study plan and can mark or progress through milestones.
- **Moves:** `OKR-1`, `OKR-3`
- **Needs from others:** `E01` (`TargetGoal` and initial skill profile).
- `Saved for this epic:` Organize DSA topic-to-subtopic progression using Striver's A-Z Sheet, and Aptitude/Core CS tracks using `prepinsta.com` as structural references.

### E03: Practice Workspace & Submission Tracking
- **Owns:** `CAP-3`
- **Delivers:** Interactive problem workspace (coding + MCQ/concept) with hints, solutions, and durable `PracticeAttempt` persistence.
- **Verifiable outcome:** A student solves a `PracticeItem` and sees their attempt, time spent, and status saved.
- **Moves:** `OKR-1`, `OKR-2`, `OKR-3`
- **Needs from others:** `E02` (`TopicModule` linkage) and Code Execution Sandbox seam.
- `Saved for this epic:` Categorize and track problems by difficulty and solve status using LeetCode and Striver's A-Z Sheet as references.

### E04: Timed Mock Assessments & Weak-Topic Recovery
- **Owns:** `CAP-4`
- **Delivers:** Server-timed `MockAssessment` runner, topic-level score breakdown, and weak-topic flags fed back into `Roadmap`.
- **Verifiable outcome:** A student finishes a timed mock and immediately gets prioritized recovery items in their plan.
- **Moves:** `OKR-3`
- **Needs from others:** `E02` (`Roadmap` update) and `E03` (problem bank).
- `Saved for this epic:` Model timed aptitude, Core CS, and company-patterned mock formats on `prepinsta.com`.

### E05: Readiness Dashboard & Streak Engine
- **Owns:** `CAP-5`
- **Delivers:** `ReadinessScore` calculation, **Daily Streak** tracker, **Trajectory graph**, and **Progress graph**.
- **Verifiable outcome:** A student views their daily streak, readiness trajectory toward their target date, and topic/difficulty progress derived from recorded attempts.
- **Moves:** `OKR-1`, `OKR-3`
- **Needs from others:** `E03` (`PracticeAttempt`) and `E04` (`MockAttempt`).
- `Saved for this epic:` Daily Streak counter/calendar (LeetCode-style); Trajectory graph (readiness/pace over time vs. target placement date); Progress graph (topic & difficulty completion breakdown inspired by LeetCode and Striver's A-Z Sheet).

### E06: AI Prep Help Chatbot
- **Owns:** `CAP-6`
- **Delivers:** Server-proxied help chatbot powered by Google AI Studio API (free tier) for concept Q&A, problem hints, and roadmap navigation.
- **Verifiable outcome:** A logged-in student asks a placement prep question and receives a grounded answer within free-tier rate limits.
- **Moves:** `OKR-1`, `OKR-2`
- **Needs from others:** `E01` (Auth) and Google AI Studio API seam.
- `Saved for this epic:` Uses Google AI Studio API key on free tier; enforce per-student rate limits and show a clear fallback message if free-tier quota is reached.

**Recommended first epic:** **E01: Student Onboarding & Diagnostic** — it establishes `Student`, `TargetGoal`, and the baseline skill profile that `E02`–`E05` all depend on.

## Deferred decisions and risks
| ID | Open Question / Deferred Decision | Owner | Needed By |
| :--- | :--- | :--- | :--- |
| **OQ-1 — Target Tracks in v1** | Confirm whether v1 launches with SWE/Tech only or also includes non-tech/analytics tracks | Product (User) | Before E01/E02 design |
| **OQ-2 — Tech Stack & Code Runner** | UI uses `shadcn/ui` (via `shadcn` MCP); select remaining web framework, database, and code execution sandbox (e.g., Judge0 vs. Piston vs. MCQ-first v1) | Winston (`bmad-agent-architect`) | Architecture Spine (`arch-spine`) |
| **OQ-3 — Content Sourcing Strategy** | Decide whether v1 uses curated internal problem bank, open-licensed datasets, or external problem links | Product (User) | Before E03 design |
| **OQ-4 — Readiness Score Formula** | Define weighting between practice volume, accuracy, recency, and mock scores | Product + Architect | Before E05 build |

| **Risk** | **Impact** | **Mitigation** |
| :--- | :--- | :--- |
| **Diagnostic friction** | Students abandon signup before reaching their roadmap | Keep diagnostic ≤ 10 min with a "skip & self-rate" fallback |
| **Content cold-start** | Empty or thin problem bank undermines daily practice | Seed core curated set for top 10 placement topics before pilot |
| **Code sandbox latency/cost** | Slow or failing code runs break practice flow | Abstract sandbox seam; support MCQ/concept items independently |
| **Google AI Studio free-tier quota** | Burst traffic exhausts RPM/RPD limits and breaks chatbot | Server-side proxy, per-student rate limiting, and graceful quota-reached message |
