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

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted diagnostic and profile record before returning a completion confirmation to the Student.
- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute the initial ReadinessScore baseline solely from recorded diagnostic attempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

## Requirements

- **E01-REQ-01 — Student Authentication:** WHEN a Student submits valid email/password or OAuth credentials, Supabase Auth shall issue a session and redirect to the PrepFlow workspace.
- **E01-REQ-02 — Unauthenticated Route Guard:** IF an unauthenticated request accesses a protected PrepFlow route, THEN Next.js middleware shall redirect the browser to the login page.
- **E01-REQ-03 — Target Goal Capture:** WHEN a Student submits role track, target tier, and target placement date, the onboarding service shall persist the TargetGoal in PostgreSQL before confirming.
- **E01-REQ-04 — Baseline Diagnostic Calibration:** WHEN a Student completes the baseline diagnostic, the onboarding service shall persist the diagnostic responses and compute the initial ReadinessScore baseline.
- **E01-REQ-05 — Diagnostic Skip Fallback:** IF a Student skips the baseline diagnostic, THEN the onboarding service shall record self-rated topic levels and mark the ReadinessScore as uncalibrated.
- **E01-REQ-06 (OKR-2) — Onboarding Funnel Telemetry:** WHEN a Student completes signup or diagnostic calibration, the telemetry logger shall record timestamped activation events.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Student signs up, logs in, and enters protected workspace | E01-REQ-01, E01-REQ-02, E01-REQ-06 | INV-3 | OKR-2 |
| **S2** | Student sets TargetGoal and completes baseline diagnostic | E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06 | INV-1, INV-2, INV-3 | OKR-2 |

## Done when

- A student signs up/logs in via Supabase Auth (email/password or OAuth) with PostgreSQL RLS enforcing `INV-3`.
- The student sets a `TargetGoal` (role track, target tier/companies, target date) and completes (or skips/self-rates) the ≤ 10-minute baseline diagnostic (`INV-1`, `INV-2`).
- Funnel telemetry records `student_created` and `diagnostic_completed` events for `OKR-2`.

## Boundaries

- Non-goal: Full study roadmap generation (`E02`) or daily practice workspace (`E03`).
- Touch point: Supabase Auth + PostgreSQL RLS — shared substrate for `E02`–`E06`; owner: `E01`.

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)
