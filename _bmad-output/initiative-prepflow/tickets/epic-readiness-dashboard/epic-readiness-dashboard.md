---
type: epic
title: "Readiness Dashboard & Streak Engine"
parent: "initiative-prepflow"
covers: ["CAP-5"]
okrs: ["OKR-1", "OKR-3"]
invariants: ["INV-2", "INV-3"]
sources: ["_bmad-output/initiative-prepflow/initiative-prepflow.md", "_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: ["epic-practice-workspace", "epic-timed-mocks"]
refined: true
risk: medium
---

# Readiness Dashboard & Streak Engine

## Description

Computes server-derived `ReadinessScore`, **Daily Streak** calendar/counter, **Trajectory graph** (actual readiness pace vs. target placement date), and **Progress graph** (topic & difficulty completion) using `shadcn/ui` + Recharts.

## Outcome

A student opens their dashboard and immediately sees their daily streak, whether their preparation pace is on track for their target date, and topic/difficulty completion across DSA, Core CS, and Aptitude.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry, weekly | S1 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | Weak-tag to `PracticeAttempt` join, bi-weekly | S2, S3 |

## Invariants

- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute every ReadinessScore solely from recorded PracticeAttempts and MockAttempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

## Requirements

- **E05-REQ-01 (OKR-1) — Daily Streak Calculation:** WHEN a Student records a PracticeAttempt or MockAttempt on a calendar day, the readiness service shall update their consecutive Daily Streak.
- **E05-REQ-02 — Streak Calendar Display:** WHEN a Student opens the dashboard, the dashboard UI shall render their current Daily Streak and activity heatmap.
- **E05-REQ-03 — Readiness Trajectory Series:** The readiness service shall compute the Student's historical ReadinessScore curve and target pace line toward their TargetGoal date.
- **E05-REQ-04 (OKR-3) — Trajectory Graph Display:** WHEN a Student views the Trajectory graph, the dashboard UI shall plot actual readiness against the target pace curve.
- **E05-REQ-07 — Current ReadinessScore:** WHEN a Student opens the dashboard, the dashboard UI shall show the current ReadinessScore or an uncalibrated state.
- **E05-REQ-05 — Topic & Difficulty Aggregation:** The readiness service shall aggregate solved PracticeItems by TopicModule and difficulty (`easy`, `medium`, `hard`).
- **E05-REQ-06 (OKR-3) — Progress Graph Display:** WHEN a Student views the Progress graph, the dashboard UI shall render topic mastery and difficulty completion charts.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Daily Streak counter and activity heatmap from recorded attempts | E05-REQ-01, E05-REQ-02 | INV-2, INV-3 | OKR-1 |
| **S2** | Current ReadinessScore and Trajectory graph against target placement date | E05-REQ-03, E05-REQ-04, E05-REQ-07 | INV-2, INV-3 | OKR-3 |
| **S3** | Topic and difficulty Progress graph across DSA, Core CS, and Aptitude | E05-REQ-05, E05-REQ-06 | INV-2, INV-3 | OKR-3 |

## Done when

- **Daily Streak**, **Trajectory graph**, and **Progress graph** render from server-computed `PracticeAttempt` and `MockAttempt` series (`AD-3`, `INV-2`).

## Boundaries

- Non-goal: Cohort/TPO admin analytics.

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)

## Notes

- Decision (2026-12-05, delegated): The ReadinessScore v1 formula is fixed in Architecture Spine AD-9; this epic may tune its weights, not its inputs (initiative Notes A3).
- Decision (2026-12-05, delegated): Streak days follow Architecture Spine AD-13 (stored timezone, completed attempts only, past days never recomputed).
- Decision (2026-12-05, delegated): 5.1 and 5.2 wait on 3.2 and 4.1 for attempt data; 5.3 needs only 3.2.
