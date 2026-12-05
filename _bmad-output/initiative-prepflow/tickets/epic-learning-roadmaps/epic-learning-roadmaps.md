---
type: epic
title: "Structured Learning Roadmaps"
parent: "initiative-prepflow"
covers: ["CAP-2"]
okrs: ["OKR-1", "OKR-3"]
invariants: ["INV-3"]
sources: ["_bmad-output/initiative-prepflow/initiative-prepflow.md", "_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: ["epic-onboarding-diagnostic"]
refined: true
risk: medium
---

# Structured Learning Roadmaps

## Description

Generates and maintains an ordered, milestone-based `Roadmap` of `TopicModule`s across DSA (Striver's A-Z Sheet structure) and Aptitude/Core CS (`prepinsta.com` structure), tailored to the student's `TargetGoal` and diagnostic/mock gaps.

## Outcome

A student sees a clear, ordered study plan from day one and can track topic milestones as they progress.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry, weekly | S2 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | `MockAttempt` weak-tag to `PracticeAttempt` join, bi-weekly | S2 |

## Invariants

- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

## Requirements

- **E02-REQ-01 — Canonical Topic Taxonomy:** The roadmap service shall store ordered TopicModules across DSA (Striver A-Z Sheet structure), Core CS, and Aptitude (`prepinsta.com` structure).
- **E02-REQ-02 — Personalized Roadmap Generation:** WHEN a Student completes onboarding calibration, the roadmap service shall generate a prioritized Roadmap ordered by TargetGoal and diagnostic gaps.
- **E02-REQ-03 — Fallback Default Roadmap:** IF a Student has no diagnostic scores yet, THEN the roadmap service shall generate the standard foundation-to-advanced Roadmap for their TargetGoal.
- **E02-REQ-04 (OKR-1) — Milestone Progress View:** WHEN a Student opens their Roadmap, the roadmap UI shall display each TopicModule status and completion percentage.
- **E02-REQ-05 (OKR-3) — Weak-Topic Re-prioritization:** WHEN a MockAttempt flags weak TopicModules, the roadmap service shall surface those TopicModules in the Student's priority queue.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Seed Striver A-Z & PrepInsta topic taxonomy and generate personalized Roadmap | E02-REQ-01, E02-REQ-02, E02-REQ-03 | INV-3 | — |
| **S2** | Student views roadmap milestones and receives weak-topic priority updates | E02-REQ-04, E02-REQ-05 | INV-3 | OKR-1, OKR-3 |

## Done when

- `TopicModule` taxonomy covers DSA (Striver A-Z style) and Aptitude/Core CS (`prepinsta.com` style).
- A student's `Roadmap` is generated from their `TargetGoal` and diagnostic profile and supports re-prioritizing weak topics from `E04`.

## Boundaries

- Non-goal: Problem-solving UI (`E03`) or timed mock engine (`E04`).

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)
