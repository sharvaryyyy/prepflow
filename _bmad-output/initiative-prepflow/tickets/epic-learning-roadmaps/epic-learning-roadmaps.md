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

- **E02-REQ-01 — Canonical Taxonomy Ordering:** The roadmap service shall order Roadmap milestones using the canonical TopicModule taxonomy seeded by `E01` story 1.3.
- **E02-REQ-02 — Personalized Roadmap Generation:** WHEN a Student completes onboarding calibration, the roadmap service shall generate a prioritized Roadmap ordered by TargetGoal and diagnostic gaps.
- **E02-REQ-06 — Self-Rating Ordering:** IF a Student skipped the diagnostic, THEN the roadmap service shall order the Roadmap by the Student's self-rated skill profile.
- **E02-REQ-03 — Fallback Default Roadmap:** IF a Student has no diagnostic scores yet, THEN the roadmap service shall generate the standard foundation-to-advanced Roadmap for their TargetGoal.
- **E02-REQ-04 (OKR-1) — Milestone Progress View:** WHEN a Student opens their Roadmap, the roadmap UI shall display each TopicModule status and completion percentage.
- **E02-REQ-05 (OKR-3) — Weak-Topic Re-prioritization:** WHEN the roadmap service receives a WeakTopicFlag, the roadmap service shall move that TopicModule to the top of the Student's priority queue.
- **E02-REQ-07 — Recovery Idempotency:** IF a WeakTopicFlag arrives for a TopicModule that already has an open flag, THEN the roadmap service shall keep a single queue entry.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Generate a personalized Roadmap over the canonical taxonomy | E02-REQ-01, E02-REQ-02, E02-REQ-06, E02-REQ-03 | INV-3 | — |
| **S2** | Student views roadmap milestones and receives weak-topic priority updates | E02-REQ-04, E02-REQ-05, E02-REQ-07 | INV-3 | OKR-1, OKR-3 |

## Done when

- Roadmaps order milestones over the canonical `TopicModule` taxonomy seeded by `E01`.
- A student's `Roadmap` is generated from their `TargetGoal` and diagnostic profile and supports re-prioritizing weak topics from `E04`.

## Boundaries

- Non-goal: Problem-solving UI (`E03`) or timed mock engine (`E04`).

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)

## Notes

- Decision (2026-12-05, delegated): The taxonomy seed moved to `E01` story 1.3 (initiative Notes A2); 2.1 waits on 1.2 for the TargetGoal and diagnostic profile.
- Decision (2026-12-05, delegated): `E02` owns weak-topic re-prioritization through a roadmap service call; `E04` story 4.2 raises the WeakTopicFlags. Story 2.2 is verified with seeded flags, so it does not wait on mocks (initiative Notes A4).
- Decision (2026-12-05, delegated): Per-student milestone state lives on RoadmapItem, not on the shared TopicModule (Architecture Spine data model).
