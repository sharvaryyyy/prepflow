---
type: epic
title: "Student Onboarding & Diagnostic"
parent: "initiative-prepflow"
covers: ["CAP-1"]
okrs: ["OKR-2"]
invariants: ["INV-1", "INV-2", "INV-3"]
sources: ["_bmad-output/initiative-prepflow/initiative-prepflow.md", "_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: []
refined: true
risk: medium
---

# Student Onboarding & Diagnostic

## Description

Sets up the Next.js 16 + `shadcn/ui` + Supabase Auth/PostgreSQL substrate (`AD-1`, `AD-2`) and delivers student login, `TargetGoal` capture, and a ≤ 10-minute baseline diagnostic.

## Outcome

A new student logs in via Supabase Auth, sets their target placement goal and date, completes (or skips/self-rates) the baseline diagnostic, and lands on their workspace with an initial skill profile.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics (`Student` created → first `PracticeAttempt`), weekly | S1, S2 |

## Invariants

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted PracticeAttempt and MockAttempt before returning a completion confirmation to the Student.
- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute every ReadinessScore solely from recorded PracticeAttempts and MockAttempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

## Requirements

- **E01-REQ-01 — Student Authentication:** WHEN a Student submits valid email/password or OAuth credentials, Supabase Auth shall issue a session and redirect to the PrepFlow workspace.
- **E01-REQ-02 — Unauthenticated Route Guard:** IF an unauthenticated request accesses a protected PrepFlow route, THEN the PrepFlow request proxy shall redirect the browser to the login page.
- **E01-REQ-03 — Target Goal Capture:** WHEN a Student submits role track, target tier, and target placement date, the onboarding service shall persist the TargetGoal in PostgreSQL before confirming.
- **E01-REQ-04 — Baseline Diagnostic Calibration:** WHEN a Student completes the baseline diagnostic, the onboarding service shall persist each answer as a PracticeAttempt with source `diagnostic` before confirming.
- **E01-REQ-09 — Initial ReadinessScore:** WHEN the diagnostic attempts are persisted, the readiness service shall compute the initial ReadinessScore from them (Architecture Spine AD-9).
- **E01-REQ-05 — Diagnostic Skip Fallback:** IF a Student skips the baseline diagnostic, THEN the onboarding service shall record self-rated topic levels as a skill profile and mark the ReadinessScore as uncalibrated.
- **E01-REQ-06 (OKR-2) — Onboarding Funnel Telemetry:** WHEN a Student completes signup or diagnostic calibration, the telemetry logger shall record timestamped activation events.
- **E01-REQ-07 — Canonical Taxonomy & Diagnostic Seed:** The onboarding service shall seed canonical TopicModules and a diagnostic PracticeItem set, each row carrying `source` and `license`.
- **E01-REQ-08 — Account Deletion:** WHEN a Student confirms account deletion, the onboarding service shall delete the account and every record the Student owns.

## Story Coverage Matrix

Build order: S1, S5, S3, S2, S4.

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Student signs up, logs in, and enters protected workspace | E01-REQ-01, E01-REQ-02 | INV-3 | — |
| **S5** | Authorization audit log and activation telemetry | E01-REQ-06 | INV-3 | OKR-2 |
| **S3** | Canonical topic taxonomy and diagnostic item seed | E01-REQ-07 | — | — |
| **S2** | Student sets TargetGoal and completes baseline diagnostic | E01-REQ-03, E01-REQ-04, E01-REQ-09, E01-REQ-05, E01-REQ-06 | INV-1, INV-2, INV-3 | OKR-2 |
| **S4** | Student deletes their account | E01-REQ-08 | INV-3 | — |

## Done when

- A student signs up/logs in via Supabase Auth (email/password or OAuth) with PostgreSQL RLS enforcing `INV-3`.
- The student sets a `TargetGoal` (role track, target tier/companies, target date) and completes (or skips/self-rates) the ≤ 10-minute baseline diagnostic (`INV-1`, `INV-2`).
- Funnel telemetry records `student_created` and `diagnostic_completed` events for `OKR-2`.
- The canonical TopicModule taxonomy and diagnostic item set are seeded with `source` and `license` on every row.
- A student can delete their account and every record they own.

## Boundaries

- Non-goal: Full study roadmap generation (`E02`) or daily practice workspace (`E03`).
- Touch point: Supabase Auth + PostgreSQL RLS — shared substrate for `E02`–`E06`; owner: `E01`.
- Touch point: authorization audit log and telemetry events table (story 1.5) — used by every epic; owner: `E01`.
- Touch point: canonical TopicModule taxonomy (story 1.3) — read by `E02`–`E05`; owner: `E01`.

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)

## Notes

- Decision (2026-12-05, delegated): Build order is 1.1, 1.5, 1.3, 1.2, 1.4. The audit log and telemetry (1.5) come before any student data beyond the account; the taxonomy seed (1.3) comes before the diagnostic (1.2) because the diagnostic scores against canonical TopicModules (initiative Notes A2, A16).
- Decision (2026-12-05, delegated): INV-1 and INV-2 use the initiative wording; diagnostic answers are PracticeAttempts with source `diagnostic` (initiative Notes A1).
- Decision (2026-12-05, delegated): Downstream epics depend on 1.2 (`E02` story 2.1) and 1.1 (`E06` story 6.1).

