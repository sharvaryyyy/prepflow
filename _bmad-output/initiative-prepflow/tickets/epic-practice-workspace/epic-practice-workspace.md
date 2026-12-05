---
type: epic
title: "Practice Workspace & Submission Tracking"
parent: "initiative-prepflow"
covers: ["CAP-3"]
okrs: ["OKR-1", "OKR-2", "OKR-3"]
invariants: ["INV-1", "INV-3"]
sources: ["_bmad-output/initiative-prepflow/initiative-prepflow.md", "_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: ["epic-learning-roadmaps"]
refined: true
risk: medium
---

# Practice Workspace & Submission Tracking

## Description

Delivers the interactive `PracticeItem` workspace for DSA coding, Core CS, and Aptitude problems with LeetCode-style difficulty tags, hints, solutions, and durable `PracticeAttempt` persistence.

## Outcome

A student practices curated problems tied to their `Roadmap` and sees every attempt, solve status, and time spent durably saved.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry (`PracticeAttempt` timestamps), weekly | S2 |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics, weekly | S2 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | Weak-tag to `PracticeAttempt` join, bi-weekly | S2 |

## Invariants

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted PracticeAttempt before returning a completion confirmation to the Student.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.

## Requirements

- **E03-REQ-01 — Curated Problem Catalog:** The practice service shall serve curated DSA, Core CS, and Aptitude PracticeItems tagged by TopicModule and difficulty (`easy`, `medium`, `hard`).
- **E03-REQ-02 — Catalog Filtering & Status:** WHEN a Student filters PracticeItems by TopicModule, difficulty, or solve status, the practice UI shall display matching items.
- **E03-REQ-03 — Interactive Workspace & Hints:** WHEN a Student opens a PracticeItem, the practice UI shall render the problem statement, progressive hints, and solution explanation.
- **E03-REQ-06 — Coding Self-Check:** WHEN a Student marks a coding PracticeItem solved, the practice service shall store the attempt with verification `self_reported`.
- **E03-REQ-04 — Durable Attempt Persistence:** WHEN a Student submits or marks a PracticeAttempt complete, the practice service shall persist the attempt and active duration before confirming.
- **E03-REQ-05 (OKR-1, OKR-2, OKR-3) — Practice Telemetry:** WHEN a PracticeAttempt is saved, the telemetry logger shall record completion timestamp and TopicModule metadata.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Student browses curated DSA, Core CS, and Aptitude problems by topic and difficulty | E03-REQ-01, E03-REQ-02 | INV-3 | — |
| **S2** | Student solves a practice item with hints and durably saves attempt & solve status | E03-REQ-03, E03-REQ-06, E03-REQ-04, E03-REQ-05 | INV-1, INV-3 | OKR-1, OKR-2, OKR-3 |

## Done when

- Curated `PracticeItem` seed covers core DSA, Core CS, and Aptitude topics linked to `TopicModule` IDs (`AD-6`).
- Every submitted `PracticeAttempt` persists atomically (`INV-1`) and emits telemetry for `OKR-1`, `OKR-2`, and `OKR-3`.

## Boundaries

- Non-goal: Timed multi-topic mocks (`E04`) or readiness/trajectory graphs (`E05`).

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)

## Notes

- Decision (2026-12-05, delegated): v1 coding practice is self-check with no live sandbox; self-reported attempts count at half weight in the ReadinessScore (initiative Notes A7, Architecture Spine AD-9).
- Decision (2026-12-05, delegated): Practice content is original or openly licensed with `source` and `license` on every row; reference sites shape structure only (initiative Notes A6).
- Decision (2026-12-05, delegated): 3.1 waits on 2.1 so the catalog can link to Roadmap milestones; `E04` story 4.1 waits on 3.1 for the problem bank, and `E06` story 6.3 waits on 3.2 for PracticeItem pages.
