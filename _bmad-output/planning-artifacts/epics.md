---
status: complete
inputDocuments:
  - _bmad-output/planning-artifacts/prds/prd-prepflow-2026-12-05/prd.md
  - _bmad-output/planning-artifacts/architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md
  - _bmad-output/planning-artifacts/initiative-prepflow.md
---

# prepflow - Epic Breakdown

## Overview

Epics and stories for PrepFlow, decomposed from the PRD, UX design and Architecture Spine. Cross-epic decisions (A1–A17) are in [initiative-prepflow.md](initiative-prepflow.md#notes).

Stories are listed in build order, which is not always number order: Epic 1 is built 1.1, 1.5, 1.3, 1.2, 1.4. `E01`–`E06` mean Epics 1–6.

## Requirements Inventory

### E01 requirements: Student Onboarding & Diagnostic

- **E01-REQ-01 — Student Authentication:** WHEN a Student submits valid email/password or OAuth credentials, Supabase Auth shall issue a session and redirect to the PrepFlow workspace.
- **E01-REQ-02 — Unauthenticated Route Guard:** IF an unauthenticated request accesses a protected PrepFlow route, THEN the PrepFlow request proxy shall redirect the browser to the login page.
- **E01-REQ-03 — Target Goal Capture:** WHEN a Student submits role track, target tier, and target placement date, the onboarding service shall persist the TargetGoal in PostgreSQL before confirming.
- **E01-REQ-04 — Baseline Diagnostic Calibration:** WHEN a Student completes the baseline diagnostic, the onboarding service shall persist each answer as a PracticeAttempt with source `diagnostic` before confirming.
- **E01-REQ-09 — Initial ReadinessScore:** WHEN the diagnostic attempts are persisted, the readiness service shall compute the initial ReadinessScore from them (Architecture Spine AD-9).
- **E01-REQ-05 — Diagnostic Skip Fallback:** IF a Student skips the baseline diagnostic, THEN the onboarding service shall record self-rated topic levels as a skill profile and mark the ReadinessScore as uncalibrated.
- **E01-REQ-06 (OKR-2) — Onboarding Funnel Telemetry:** WHEN a Student completes signup or diagnostic calibration, the telemetry logger shall record timestamped activation events.
- **E01-REQ-07 — Canonical Taxonomy & Diagnostic Seed:** The onboarding service shall seed canonical TopicModules and a diagnostic PracticeItem set, each row carrying `source` and `license`.
- **E01-REQ-08 — Account Deletion:** WHEN a Student confirms account deletion, the onboarding service shall delete the account and every record the Student owns.

### E02 requirements: Structured Learning Roadmaps

- **E02-REQ-01 — Canonical Taxonomy Ordering:** The roadmap service shall order Roadmap milestones using the canonical TopicModule taxonomy seeded by `E01` story 1.3.
- **E02-REQ-02 — Personalized Roadmap Generation:** WHEN a Student completes onboarding calibration, the roadmap service shall generate a prioritized Roadmap ordered by TargetGoal and diagnostic gaps.
- **E02-REQ-06 — Self-Rating Ordering:** IF a Student skipped the diagnostic, THEN the roadmap service shall order the Roadmap by the Student's self-rated skill profile.
- **E02-REQ-03 — Fallback Default Roadmap:** IF a Student has no diagnostic scores yet, THEN the roadmap service shall generate the standard foundation-to-advanced Roadmap for their TargetGoal.
- **E02-REQ-04 (OKR-1) — Milestone Progress View:** WHEN a Student opens their Roadmap, the roadmap UI shall display each TopicModule status and completion percentage.
- **E02-REQ-05 (OKR-3) — Weak-Topic Re-prioritization:** WHEN the roadmap service receives a WeakTopicFlag, the roadmap service shall move that TopicModule to the top of the Student's priority queue.
- **E02-REQ-07 — Recovery Idempotency:** IF a WeakTopicFlag arrives for a TopicModule that already has an open flag, THEN the roadmap service shall keep a single queue entry.

### E03 requirements: Practice Workspace & Submission Tracking

- **E03-REQ-01 — Curated Problem Catalog:** The practice service shall serve curated DSA, Core CS, and Aptitude PracticeItems tagged by TopicModule and difficulty (`easy`, `medium`, `hard`).
- **E03-REQ-02 — Catalog Filtering & Status:** WHEN a Student filters PracticeItems by TopicModule, difficulty, or solve status, the practice UI shall display matching items.
- **E03-REQ-03 — Interactive Workspace & Hints:** WHEN a Student opens a PracticeItem, the practice UI shall render the problem statement, progressive hints, and solution explanation.
- **E03-REQ-06 — Coding Self-Check:** WHEN a Student marks a coding PracticeItem solved, the practice service shall store the attempt with verification `self_reported`.
- **E03-REQ-04 — Durable Attempt Persistence:** WHEN a Student submits or marks a PracticeAttempt complete, the practice service shall persist the attempt and active duration before confirming.
- **E03-REQ-05 (OKR-1, OKR-2, OKR-3) — Practice Telemetry:** WHEN a PracticeAttempt is saved, the telemetry logger shall record completion timestamp and TopicModule metadata.

### E04 requirements: Timed Mock Assessments & Weak-Topic Recovery

- **E04-REQ-01 — Mock Session Start:** WHEN a Student starts a MockAssessment, the mock service shall persist `started_at` and `expires_at` in PostgreSQL.
- **E04-REQ-02 — Server-Enforced Expiry:** IF a Student submits a MockAttempt after `expires_at` plus the grace period, THEN the mock service shall reject new edits and finalize the attempt as expired (Architecture Spine AD-10).
- **E04-REQ-03 — Durable Mock Scoring:** WHEN a MockAttempt is finalized, the mock service shall persist total and per-TopicModule scores before returning results.
- **E04-REQ-04 — Weak-Topic Breakdown:** WHEN a Student views a completed MockAttempt, the mock UI shall display per-TopicModule accuracy and flagged weak topics.
- **E04-REQ-05 (OKR-3) — Weak-Topic Flagging:** WHEN a MockAttempt is finalized with weak TopicModules, the mock service shall record a WeakTopicFlag for each and send it to the roadmap service.
- **E04-REQ-06 — No AI Help During a Live Mock:** WHILE a Student has an in-progress MockAttempt, the AI tutor service shall refuse questions with a mock-in-progress message.

### E05 requirements: Readiness Dashboard & Streak Engine

- **E05-REQ-01 (OKR-1) — Daily Streak Calculation:** WHEN a Student records a PracticeAttempt or MockAttempt on a calendar day, the readiness service shall update their consecutive Daily Streak.
- **E05-REQ-02 — Streak Calendar Display:** WHEN a Student opens the dashboard, the dashboard UI shall render their current Daily Streak and activity heatmap.
- **E05-REQ-03 — Readiness Trajectory Series:** The readiness service shall compute the Student's historical ReadinessScore curve and target pace line toward their TargetGoal date.
- **E05-REQ-04 (OKR-3) — Trajectory Graph Display:** WHEN a Student views the Trajectory graph, the dashboard UI shall plot actual readiness against the target pace curve.
- **E05-REQ-07 — Current ReadinessScore:** WHEN a Student opens the dashboard, the dashboard UI shall show the current ReadinessScore or an uncalibrated state.
- **E05-REQ-05 — Topic & Difficulty Aggregation:** The readiness service shall aggregate solved PracticeItems by TopicModule and difficulty (`easy`, `medium`, `hard`).
- **E05-REQ-06 (OKR-3) — Progress Graph Display:** WHEN a Student views the Progress graph, the dashboard UI shall render topic mastery and difficulty completion charts.

### E06 requirements: AI Prep Help Chatbot

- **E06-REQ-01 — Server-Proxied AI Help Chat:** WHEN an authenticated Student submits a placement prep question, `/api/ai/chat` shall call `@google/genai` server-side and return the model's answer.
- **E06-REQ-05 — No Personal Data to Gemini:** The AI tutor service shall exclude the Student's name and email from every prompt.
- **E06-REQ-02 — Topic Context Grounding:** WHEN a Student asks from a TopicModule or PracticeItem page, the AI tutor service shall attach that item's non-sensitive context to the prompt.
- **E06-REQ-03 — Per-Student Free-Tier Rate Limit:** IF a Student exceeds the configured per-minute or daily request cap, THEN `/api/ai/chat` shall reject the request with HTTP `429` and remaining cooldown.
- **E06-REQ-04 — Graceful Quota Fallback:** IF Google AI Studio returns a quota error, server error, timeout, or blocked response, THEN the chatbot UI shall display a fallback message without interrupting practice.

### FR Coverage Map

| Requirement | Built in |
| --- | --- |
| E01-REQ-01 | 1.1 |
| E01-REQ-02 | 1.1 |
| E01-REQ-03 | 1.2 |
| E01-REQ-04 | 1.2 |
| E01-REQ-09 | 1.2 |
| E01-REQ-05 | 1.2 |
| E01-REQ-06 | 1.5, 1.2 |
| E01-REQ-07 | 1.3 |
| E01-REQ-08 | 1.4 |
| E02-REQ-01 | 2.1 |
| E02-REQ-02 | 2.1 |
| E02-REQ-06 | 2.1 |
| E02-REQ-03 | 2.1 |
| E02-REQ-04 | 2.2 |
| E02-REQ-05 | 2.2 |
| E02-REQ-07 | 2.2 |
| E03-REQ-01 | 3.1 |
| E03-REQ-02 | 3.1 |
| E03-REQ-03 | 3.2 |
| E03-REQ-06 | 3.2 |
| E03-REQ-04 | 3.2 |
| E03-REQ-05 | 3.2 |
| E04-REQ-01 | 4.1 |
| E04-REQ-02 | 4.1 |
| E04-REQ-03 | 4.1 |
| E04-REQ-04 | 4.2 |
| E04-REQ-05 | 4.2 |
| E04-REQ-06 | 4.1 |
| E05-REQ-01 | 5.1 |
| E05-REQ-02 | 5.1 |
| E05-REQ-03 | 5.2 |
| E05-REQ-04 | 5.2 |
| E05-REQ-07 | 5.2 |
| E05-REQ-05 | 5.3 |
| E05-REQ-06 | 5.3 |
| E06-REQ-01 | 6.1 |
| E06-REQ-05 | 6.1 |
| E06-REQ-02 | 6.3 |
| E06-REQ-03 | 6.2 |
| E06-REQ-04 | 6.2 |

## Delivery order

1. **Student Onboarding & Diagnostic** — A new student logs in via Supabase Auth, sets a TargetGoal, and completes a baseline diagnostic to receive an initial skill profile.
2. **Structured Learning Roadmaps** — A student receives an ordered, trackable study Roadmap across DSA (Striver A-Z) and Aptitude/Core CS (PrepInsta) tailored to their TargetGoal and gaps. Waits on E01 (TargetGoal and initial skill profile).
3. **Practice Workspace & Submission Tracking** — A student solves LeetCode-style coding, CS, and aptitude PracticeItems with hints, solutions, and durable PracticeAttempt persistence. Waits on E02 (TopicModule taxonomy and linkage).
4. **Timed Mock Assessments & Weak-Topic Recovery** — A student takes server-timed MockAssessments modeled on PrepInsta patterns and receives automatic weak-topic recovery updates in their Roadmap. Waits on E02 (Roadmap weak-topic update); E03 (PracticeItem problem bank).
5. **Readiness Dashboard & Streak Engine** — A student tracks their Daily Streak, Readiness Trajectory graph toward their target date, and topic/difficulty Progress graph from recorded attempts. Waits on E03 (PracticeAttempt records); E04 (MockAttempt records).
6. **AI Prep Help Chatbot** — A logged-in student asks placement prep questions and receives server-proxied Google AI Studio (free tier) guidance within per-student rate limits. Waits on E01 (Authenticated Student session); E03 (TopicModule and PracticeItem pages for topic-grounded questions).

## Epic 1: Student Onboarding & Diagnostic

A new student logs in via Supabase Auth, sets their target placement goal and date, completes (or skips/self-rates) the baseline diagnostic, and lands on their workspace with an initial skill profile.

**Description**

Sets up the Next.js 16 + `shadcn/ui` + Supabase Auth/PostgreSQL substrate (`AD-1`, `AD-2`) and delivers student login, `TargetGoal` capture, and a ≤ 10-minute baseline diagnostic.

**OKRs**

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics (`Student` created → first `PracticeAttempt`), weekly | S1, S2 |

**Invariants**

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted PracticeAttempt and MockAttempt before returning a completion confirmation to the Student.
- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute every ReadinessScore solely from recorded PracticeAttempts and MockAttempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

**Done when**

- A student signs up/logs in via Supabase Auth (email/password or OAuth) with PostgreSQL RLS enforcing `INV-3`.
- The student sets a `TargetGoal` (role track, target tier/companies, target date) and completes (or skips/self-rates) the ≤ 10-minute baseline diagnostic (`INV-1`, `INV-2`).
- Funnel telemetry records `student_created` and `diagnostic_completed` events for `OKR-2`.
- The canonical TopicModule taxonomy and diagnostic item set are seeded with `source` and `license` on every row.
- A student can delete their account and every record they own.

**Boundaries**

- Non-goal: Full study roadmap generation (`E02`) or daily practice workspace (`E03`).
- Touch point: Supabase Auth + PostgreSQL RLS — shared substrate for `E02`–`E06`; owner: `E01`.
- Touch point: authorization audit log and telemetry events table (story 1.5) — used by every epic; owner: `E01`.
- Touch point: canonical TopicModule taxonomy (story 1.3) — read by `E02`–`E05`; owner: `E01`.

**Notes**

- Decision (2026-12-05, delegated): Build order is 1.1, 1.5, 1.3, 1.2, 1.4. The audit log and telemetry (1.5) come before any student data beyond the account; the taxonomy seed (1.3) comes before the diagnostic (1.2) because the diagnostic scores against canonical TopicModules (initiative Notes A2, A16).
- Decision (2026-12-05, delegated): INV-1 and INV-2 use the initiative wording; diagnostic answers are PracticeAttempts with source `diagnostic` (initiative Notes A1).
- Decision (2026-12-05, delegated): Downstream epics depend on 1.2 (`E02` story 2.1) and 1.1 (`E06` story 6.1).

### Story 1.1: Student signs up and logs in via Supabase Auth

Initialize the Next.js 16 + shadcn/ui + Supabase SSR app so a student signs up or logs in (email/password or Google) and enters a protected, RLS-isolated workspace. A person provisions the Supabase project, keys, Google provider and custom SMTP first.

- Depends on: nothing
- Invariants: INV-3
- OKRs: none
- Risk: medium
- Needs a person: yes, see the description
- Detailed story file: [1-1-student-signs-up-and-logs-in-via-supabase-auth.md](../implementation-artifacts/1-1-student-signs-up-and-logs-in-via-supabase-auth.md)

**Acceptance Criteria:**

- A new student registers or logs in via Supabase Auth, is redirected to the protected workspace, and cannot read another student's rows under RLS.
- E01-REQ-01: WHEN a Student submits valid email/password or OAuth credentials, Supabase Auth shall issue a session and redirect to the PrepFlow workspace.
- E01-REQ-02: IF an unauthenticated request accesses a protected PrepFlow route, THEN the PrepFlow request proxy shall redirect the browser to the login page.

### Story 1.5: Authorization audit log and activation telemetry

Add the append-only authorization audit log (cross-student reads denied and recorded, AD-7) and the telemetry events table with student_created and onboarding_started events (AD-11).

- Depends on: 1.1
- Invariants: INV-3
- OKRs: OKR-2
- Risk: medium

**Acceptance Criteria:**

- Student A requesting Student B record gets no data and one audit row is written; a new signup writes exactly one student_created event; students can read neither table.
- E01-REQ-06: WHEN a Student completes signup or diagnostic calibration, the telemetry logger shall record timestamped activation events.

### Story 1.3: Seed canonical topic taxonomy and diagnostic item set

Seed the canonical SWE/tech TopicModule taxonomy (DSA, Core CS, Aptitude, structured after Striver A-Z and prepinsta.com but with original or openly licensed content) and a diagnostic PracticeItem set tagged to it, every row carrying source and license.

- Depends on: 1.1
- Invariants: none
- OKRs: none
- Risk: medium

**Acceptance Criteria:**

- After seeding, every diagnostic PracticeItem references an existing TopicModule with a difficulty tier, and no TopicModule, PracticeItem or answer-key row lacks source or license.
- E01-REQ-07: The onboarding service shall seed canonical TopicModules and a diagnostic PracticeItem set, each row carrying `source` and `license`.

### Story 1.2: Student sets target goal and completes baseline diagnostic

An authenticated student sets their TargetGoal (SWE/tech track, target tier, placement date after today) and completes the <= 10-minute diagnostic, stored as PracticeAttempts with source diagnostic, or skips with a self-rating.

- Depends on: 1.3, 1.5
- Invariants: INV-1, INV-2, INV-3
- OKRs: OKR-2
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- Submitting TargetGoal and diagnostic persists both in Postgres, computes the initial ReadinessScore per AD-9 (or marks it uncalibrated on skip), and emits diagnostic_completed or diagnostic_skipped.
- E01-REQ-03: WHEN a Student submits role track, target tier, and target placement date, the onboarding service shall persist the TargetGoal in PostgreSQL before confirming.
- E01-REQ-04: WHEN a Student completes the baseline diagnostic, the onboarding service shall persist each answer as a PracticeAttempt with source `diagnostic` before confirming.
- E01-REQ-09: WHEN the diagnostic attempts are persisted, the readiness service shall compute the initial ReadinessScore from them (Architecture Spine AD-9).
- E01-REQ-05: IF a Student skips the baseline diagnostic, THEN the onboarding service shall record self-rated topic levels as a skill profile and mark the ReadinessScore as uncalibrated.
- E01-REQ-06: WHEN a Student completes signup or diagnostic calibration, the telemetry logger shall record timestamped activation events.

### Story 1.4: Student deletes their account

A signed-in student confirms account deletion in settings; the account and every record they own are removed, audit events keep only a hashed id, and the session ends.

- Depends on: 1.1, 1.5
- Invariants: INV-3
- OKRs: none
- Risk: medium
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- After a student deletes their account, a service-role query finds no row owned by their id in any Student-owned table and their login no longer works.
- E01-REQ-08: WHEN a Student confirms account deletion, the onboarding service shall delete the account and every record the Student owns.

## Epic 2: Structured Learning Roadmaps

A student sees a clear, ordered study plan from day one and can track topic milestones as they progress.

**Description**

Generates and maintains an ordered, milestone-based `Roadmap` of `TopicModule`s across DSA (Striver's A-Z Sheet structure) and Aptitude/Core CS (`prepinsta.com` structure), tailored to the student's `TargetGoal` and diagnostic/mock gaps.

**OKRs**

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry, weekly | S2 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | `MockAttempt` weak-tag to `PracticeAttempt` join, bi-weekly | S2 |

**Invariants**

- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

**Done when**

- Roadmaps order milestones over the canonical `TopicModule` taxonomy seeded by `E01`.
- A student's `Roadmap` is generated from their `TargetGoal` and diagnostic profile and supports re-prioritizing weak topics from `E04`.

**Boundaries**

- Non-goal: Problem-solving UI (`E03`) or timed mock engine (`E04`).

**Notes**

- Decision (2026-12-05, delegated): The taxonomy seed moved to `E01` story 1.3 (initiative Notes A2); 2.1 waits on 1.2 for the TargetGoal and diagnostic profile.
- Decision (2026-12-05, delegated): `E02` owns weak-topic re-prioritization through a roadmap service call; `E04` story 4.2 raises the WeakTopicFlags. Story 2.2 is verified with seeded flags, so it does not wait on mocks (initiative Notes A4).
- Decision (2026-12-05, delegated): Per-student milestone state lives on RoadmapItem, not on the shared TopicModule (Architecture Spine data model).

### Story 2.1: Generate personalized Roadmap over the canonical taxonomy

Generate a personalized Roadmap of RoadmapItems over the canonical TopicModule taxonomy (seeded in 1.3), ordered by the student's TargetGoal and diagnostic gaps, by self-rating when skipped, or by default order.

- Depends on: 1.2
- Invariants: INV-3
- OKRs: none
- Risk: low

**Acceptance Criteria:**

- After onboarding, a student's Roadmap is persisted with RoadmapItems ordered by diagnostic gaps, by self-rating when skipped, or by default order with no profile.
- E02-REQ-01: The roadmap service shall order Roadmap milestones using the canonical TopicModule taxonomy seeded by `E01` story 1.3.
- E02-REQ-02: WHEN a Student completes onboarding calibration, the roadmap service shall generate a prioritized Roadmap ordered by TargetGoal and diagnostic gaps.
- E02-REQ-06: IF a Student skipped the diagnostic, THEN the roadmap service shall order the Roadmap by the Student's self-rated skill profile.
- E02-REQ-03: IF a Student has no diagnostic scores yet, THEN the roadmap service shall generate the standard foundation-to-advanced Roadmap for their TargetGoal.

### Story 2.2: Student views roadmap milestones and weak-topic priority updates

Display the student's interactive Roadmap with TopicModule completion progress and support re-prioritizing weak topics flagged by mocks.

- Depends on: 2.1
- Invariants: INV-3
- OKRs: OKR-1, OKR-3
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- The Roadmap page renders each RoadmapItem with status and completion percentage; a seeded WeakTopicFlag moves its TopicModule to the top of the queue, and a duplicate flag adds no second entry.
- E02-REQ-04: WHEN a Student opens their Roadmap, the roadmap UI shall display each TopicModule status and completion percentage.
- E02-REQ-05: WHEN the roadmap service receives a WeakTopicFlag, the roadmap service shall move that TopicModule to the top of the Student's priority queue.
- E02-REQ-07: IF a WeakTopicFlag arrives for a TopicModule that already has an open flag, THEN the roadmap service shall keep a single queue entry.

## Epic 3: Practice Workspace & Submission Tracking

A student practices curated problems tied to their `Roadmap` and sees every attempt, solve status, and time spent durably saved.

**Description**

Delivers the interactive `PracticeItem` workspace for DSA coding, Core CS, and Aptitude problems with LeetCode-style difficulty tags, hints, solutions, and durable `PracticeAttempt` persistence.

**OKRs**

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry (`PracticeAttempt` timestamps), weekly | S2 |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics, weekly | S2 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | Weak-tag to `PracticeAttempt` join, bi-weekly | S2 |

**Invariants**

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted PracticeAttempt before returning a completion confirmation to the Student.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

**Done when**

- Curated `PracticeItem` seed covers core DSA, Core CS, and Aptitude topics linked to `TopicModule` IDs (`AD-6`).
- Every submitted `PracticeAttempt` persists atomically (`INV-1`) and emits telemetry for `OKR-1`, `OKR-2`, and `OKR-3`.

**Boundaries**

- Non-goal: Timed multi-topic mocks (`E04`) or readiness/trajectory graphs (`E05`).

**Notes**

- Decision (2026-12-05, delegated): v1 coding practice is self-check with no live sandbox; self-reported attempts count at half weight in the ReadinessScore (initiative Notes A7, Architecture Spine AD-9).
- Decision (2026-12-05, delegated): Practice content is original or openly licensed with `source` and `license` on every row; reference sites shape structure only (initiative Notes A6).
- Decision (2026-12-05, delegated): 3.1 waits on 2.1 so the catalog can link to Roadmap milestones; `E04` story 4.1 waits on 3.1 for the problem bank, and `E06` story 6.3 waits on 3.2 for PracticeItem pages.

### Story 3.1: Student browses curated problems by topic and LeetCode-style difficulty

Seed curated DSA, Core CS, and Aptitude PracticeItems (original or openly licensed, with source and license) linked to TopicModules and let students filter by topic, difficulty, and solve status.

- Depends on: 2.1
- Invariants: INV-3
- OKRs: none
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- With a TopicModule and difficulty selected, the catalog lists exactly the seeded items matching both, each with its difficulty badge and the student's solve status.
- E03-REQ-01: The practice service shall serve curated DSA, Core CS, and Aptitude PracticeItems tagged by TopicModule and difficulty (`easy`, `medium`, `hard`).
- E03-REQ-02: WHEN a Student filters PracticeItems by TopicModule, difficulty, or solve status, the practice UI shall display matching items.

### Story 3.2: Student solves a practice item with hints and durably saves attempt

Provide the interactive problem workspace (MCQ/concept answers scored on the server, coding as self-check with a stub runner adapter) with progressive hints and durable PracticeAttempt persistence.

- Depends on: 3.1
- Invariants: INV-1, INV-3
- OKRs: OKR-1, OKR-2, OKR-3
- Risk: medium
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- Submitting a PracticeAttempt saves status and active duration in Postgres before confirming, a retried submit creates no duplicate, coding solves are stored as self_reported, and practice_attempt_completed is recorded.
- E03-REQ-03: WHEN a Student opens a PracticeItem, the practice UI shall render the problem statement, progressive hints, and solution explanation.
- E03-REQ-06: WHEN a Student marks a coding PracticeItem solved, the practice service shall store the attempt with verification `self_reported`.
- E03-REQ-04: WHEN a Student submits or marks a PracticeAttempt complete, the practice service shall persist the attempt and active duration before confirming.
- E03-REQ-05: WHEN a PracticeAttempt is saved, the telemetry logger shall record completion timestamp and TopicModule metadata.

## Epic 4: Timed Mock Assessments & Weak-Topic Recovery

A student completes a timed mock under real pressure, sees a topic-level breakdown, and gets weak topics prioritized in their active study plan.

**Description**

Provides server-timed `MockAssessment` tests modeled on `prepinsta.com` aptitude, Core CS, and company-patterned formats, scoring results by topic and feeding weak-topic recovery back into the student's `Roadmap`.

**OKRs**

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | `MockAttempt` weak-tag to `PracticeAttempt` join, bi-weekly | S2 |

**Invariants**

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted MockAttempt before returning a completion confirmation to the Student.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.
- **INV-4 — Timed Mock Integrity:** WHILE a MockAssessment is active, the PrepFlow platform shall enforce the configured time limit on the server and lock submissions upon expiry.

**Done when**

- Server-authoritative timer (`AD-4`) enforces `INV-4` and auto-locks expired `MockAttempt`s.
- Completed mocks compute topic-level scores and flag weak `TopicModule`s in the student's `Roadmap`.

**Boundaries**

- Non-goal: Live proctored university/employer exams.

**Notes**

- Decision (2026-12-05, delegated): Mock edge rules (answer autosave, one in-progress attempt, 5-second grace, lazy finalization, snapshot at start) follow Architecture Spine AD-10.
- Decision (2026-12-05, delegated): `E04` raises WeakTopicFlags; `E02` re-prioritizes the Roadmap, so 4.2 waits on 2.2 (initiative Notes A4).
- Decision (2026-12-05, delegated): The AI tutor refuses questions during a live mock; this lands with 4.1 because `E06` can ship earlier (initiative Notes A5).
- Decision (2026-12-05, delegated): 4.1 seeds MockAssessment templates and questions from original or openly licensed content, reusing the TopicModule taxonomy; answer keys stay unreadable to students (Architecture Spine AD-8, AD-15).

### Story 4.1: Student launches and completes a server-timed PrepInsta-style MockAssessment

Seed MockAssessment templates and questions (original or openly licensed, answer keys hidden from students) and run timed aptitude, Core CS, and company-patterned mocks with server-enforced expiry, answer autosave, durable scoring, and the AI tutor locked while a mock is live.

- Depends on: 3.1
- Invariants: INV-1, INV-3, INV-4
- OKRs: none
- Risk: medium
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- Starting a mock records server timestamps; a second start returns the same attempt; answers after expires_at plus 5 seconds are rejected; finalized attempts persist total and per-topic scores; an AI question during the mock is refused.
- E04-REQ-01: WHEN a Student starts a MockAssessment, the mock service shall persist `started_at` and `expires_at` in PostgreSQL.
- E04-REQ-02: IF a Student submits a MockAttempt after `expires_at` plus the grace period, THEN the mock service shall reject new edits and finalize the attempt as expired (Architecture Spine AD-10).
- E04-REQ-03: WHEN a MockAttempt is finalized, the mock service shall persist total and per-TopicModule scores before returning results.
- E04-REQ-06: WHILE a Student has an in-progress MockAttempt, the AI tutor service shall refuse questions with a mock-in-progress message.

### Story 4.2: Student views topic breakdown and auto-queues weak topics into Roadmap

Display per-TopicModule mock accuracy and automatically feed weak TopicModules back into the student's priority Roadmap queue.

- Depends on: 4.1, 2.2
- Invariants: INV-3
- OKRs: OKR-3
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- Completing a mock shows per-topic accuracy, records one WeakTopicFlag per weak TopicModule, and those modules appear at the top of the student's Roadmap.
- E04-REQ-04: WHEN a Student views a completed MockAttempt, the mock UI shall display per-TopicModule accuracy and flagged weak topics.
- E04-REQ-05: WHEN a MockAttempt is finalized with weak TopicModules, the mock service shall record a WeakTopicFlag for each and send it to the roadmap service.

## Epic 5: Readiness Dashboard & Streak Engine

A student opens their dashboard and immediately sees their daily streak, whether their preparation pace is on track for their target date, and topic/difficulty completion across DSA, Core CS, and Aptitude.

**Description**

Computes server-derived `ReadinessScore`, **Daily Streak** calendar/counter, **Trajectory graph** (actual readiness pace vs. target placement date), and **Progress graph** (topic & difficulty completion) using `shadcn/ui` + Recharts.

**OKRs**

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry, weekly | S1 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | Weak-tag to `PracticeAttempt` join, bi-weekly | S2, S3 |

**Invariants**

- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute every ReadinessScore solely from recorded PracticeAttempts and MockAttempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

**Done when**

- **Daily Streak**, **Trajectory graph**, and **Progress graph** render from server-computed `PracticeAttempt` and `MockAttempt` series (`AD-3`, `INV-2`).

**Boundaries**

- Non-goal: Cohort/TPO admin analytics.

**Notes**

- Decision (2026-12-05, delegated): The ReadinessScore v1 formula is fixed in Architecture Spine AD-9; this epic may tune its weights, not its inputs (initiative Notes A3).
- Decision (2026-12-05, delegated): Streak days follow Architecture Spine AD-13 (stored timezone, completed attempts only, past days never recomputed).
- Decision (2026-12-05, delegated): 5.1 and 5.2 wait on 3.2 and 4.1 for attempt data; 5.3 needs only 3.2.

### Story 5.1: Student views Daily Streak counter and activity calendar

Compute consecutive study days on the server from PracticeAttempt and MockAttempt timestamps and render a LeetCode-style Daily Streak widget and calendar.

- Depends on: 3.2, 4.1
- Invariants: INV-2, INV-3
- OKRs: OKR-1
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- After a student completes a practice item or submits a mock, the next dashboard load shows the Daily Streak and heatmap including that day in the student's stored timezone.
- E05-REQ-01: WHEN a Student records a PracticeAttempt or MockAttempt on a calendar day, the readiness service shall update their consecutive Daily Streak.
- E05-REQ-02: WHEN a Student opens the dashboard, the dashboard UI shall render their current Daily Streak and activity heatmap.

### Story 5.2: Student views current ReadinessScore and Trajectory graph

Show the current ReadinessScore (or uncalibrated) and compute ReadinessSnapshot history and the target pace curve on the server, rendered as the Trajectory graph with the shadcn chart component.

- Depends on: 3.2, 4.1
- Invariants: INV-2, INV-3
- OKRs: OKR-3
- Risk: medium
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- The dashboard shows the current ReadinessScore per AD-9 (or uncalibrated), and the Trajectory graph plots every ReadinessSnapshot alongside the target pace curve to the TargetGoal date.
- E05-REQ-03: The readiness service shall compute the Student's historical ReadinessScore curve and target pace line toward their TargetGoal date.
- E05-REQ-04: WHEN a Student views the Trajectory graph, the dashboard UI shall plot actual readiness against the target pace curve.
- E05-REQ-07: WHEN a Student opens the dashboard, the dashboard UI shall show the current ReadinessScore or an uncalibrated state.

### Story 5.3: Student views topic and difficulty Progress graph

Aggregate completed PracticeItems by TopicModule and difficulty tier on the server and render the Progress graph using shadcn/ui + Recharts.

- Depends on: 3.2
- Invariants: INV-2, INV-3
- OKRs: OKR-3
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- The Progress graph's easy/medium/hard counts and per-topic completion equal the counts from a direct query of the student's completed PracticeAttempts.
- E05-REQ-05: The readiness service shall aggregate solved PracticeItems by TopicModule and difficulty (`easy`, `medium`, `hard`).
- E05-REQ-06: WHEN a Student views the Progress graph, the dashboard UI shall render topic mastery and difficulty completion charts.

## Epic 6: AI Prep Help Chatbot

A logged-in student asks a placement prep question and receives grounded guidance without exposing the API key or exhausting free-tier quotas.

**Description**

Provides a server-proxied AI placement prep help chatbot using `@google/genai` (Google AI Studio API free tier) for concept explanations, problem hints, and roadmap navigation, protected by per-student rate limits.

**OKRs**

None owned. The chatbot supports engagement, but no OKR is measured from chat activity (initiative Notes A13).

**Invariants**

- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.
- **INV-5 — AI Key & Free-Tier Quota Protection:** The PrepFlow platform shall proxy all Google AI Studio API requests through the server and enforce per-student rate limits within free-tier quotas.

**Done when**

- `/api/ai/chat` proxies `@google/genai` server-side with `GEMINI_API_KEY` (`AD-5`), enforces per-student rate limits, and degrades gracefully when free-tier quota is reached.

**Boundaries**

- Non-goal: Automated grading of code submissions or AI resume/voice interviews (deferred post-v1).

**Notes**

- Decision (2026-12-05, delegated): Topic grounding (E06-REQ-02) is split into story 6.3 after `E03` story 3.2, which keeps each story small. The epic waits on `E03` because 6.3 needs its PracticeItem pages; it owns no OKR, so the wait costs no goal (initiative Notes A13, A14).
- Decision (2026-12-05, delegated): Rate limits use Postgres counters plus a project-wide budget, and every non-OK Gemini outcome maps to the fallback without using the student's quota (Architecture Spine AD-5).
- Decision (2026-12-05, delegated): The chat UI shows a short privacy notice; prompts are kept no more than 30 days (initiative Notes A9, A10).

### Story 6.1: Student asks placement prep questions via Google AI Studio chatbot

Build the shadcn/ui Help Chatbot panel backed by /api/ai/chat using @google/genai and GEMINI_API_KEY on the server, with a short privacy notice and no name or email in prompts. A person adds GEMINI_API_KEY to .env.local first.

- Depends on: 1.1
- Invariants: INV-3, INV-5
- OKRs: none
- Risk: low
- Needs a person: yes, see the description
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- An authenticated student sends a question and receives a Gemini answer; the API key never appears in browser network traffic or bundles; the logged prompt contains no name or email.
- E06-REQ-01: WHEN an authenticated Student submits a placement prep question, `/api/ai/chat` shall call `@google/genai` server-side and return the model's answer.
- E06-REQ-05: The AI tutor service shall exclude the Student's name and email from every prompt.

### Story 6.2: Enforce per-student free-tier rate limits and graceful quota fallback

Add per-student RPM/daily rate limiting on /api/ai/chat and display a clear fallback message when Google AI Studio free-tier quota is reached.

- Depends on: 6.1
- Invariants: INV-5
- OKRs: none
- Risk: low

**Acceptance Criteria:**

- Exceeding the per-student cap returns HTTP 429 with cooldown; exhausting the project budget, a Gemini 5xx, a timeout, or a blocked reply each shows the fallback and does not use the student's quota.
- E06-REQ-03: IF a Student exceeds the configured per-minute or daily request cap, THEN `/api/ai/chat` shall reject the request with HTTP `429` and remaining cooldown.
- E06-REQ-04: IF Google AI Studio returns a quota error, server error, timeout, or blocked response, THEN the chatbot UI shall display a fallback message without interrupting practice.

### Story 6.3: Student asks topic-grounded questions from practice pages

When a student opens the chatbot from a TopicModule or PracticeItem page, the server attaches that item's non-sensitive context (never answer keys or solutions before an attempt) to the prompt.

- Depends on: 6.1, 3.2
- Invariants: none
- OKRs: none
- Risk: low
- Note: UI follows the project DESIGN.md (initiative decision 2026-12-05).

**Acceptance Criteria:**

- A question asked from a PracticeItem page sends a prompt containing that item's statement and topic but no answer key, and a question asked elsewhere sends no item context.
- E06-REQ-02: WHEN a Student asks from a TopicModule or PracticeItem page, the AI tutor service shall attach that item's non-sensitive context to the prompt.
