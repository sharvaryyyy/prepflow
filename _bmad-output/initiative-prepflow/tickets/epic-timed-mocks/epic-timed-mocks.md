---
type: epic
title: "Timed Mock Assessments & Weak-Topic Recovery"
parent: "initiative-prepflow"
covers: ["CAP-4"]
okrs: ["OKR-3"]
invariants: ["INV-1", "INV-3", "INV-4"]
sources: ["_bmad-output/initiative-prepflow/initiative-prepflow.md", "_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: ["epic-learning-roadmaps", "epic-practice-workspace"]
refined: true
risk: medium
---

# Timed Mock Assessments & Weak-Topic Recovery

## Description

Provides server-timed `MockAssessment` tests modeled on `prepinsta.com` aptitude, Core CS, and company-patterned formats, scoring results by topic and feeding weak-topic recovery back into the student's `Roadmap`.

## Outcome

A student completes a timed mock under real pressure, sees a topic-level breakdown, and gets weak topics prioritized in their active study plan.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | `MockAttempt` weak-tag to `PracticeAttempt` join, bi-weekly | S2 |

## Invariants

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted MockAttempt before returning a completion confirmation to the Student.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.
- **INV-4 — Timed Mock Integrity:** WHILE a MockAssessment is active, the PrepFlow platform shall enforce the configured time limit on the server and lock submissions upon expiry.

## Requirements

- **E04-REQ-01 — Mock Session Start:** WHEN a Student starts a MockAssessment, the mock service shall persist `started_at` and `expires_at` in PostgreSQL.
- **E04-REQ-02 — Server-Enforced Expiry:** IF a Student submits a MockAttempt after `expires_at` plus the grace period, THEN the mock service shall reject new edits and finalize the attempt as expired (Architecture Spine AD-10).
- **E04-REQ-03 — Durable Mock Scoring:** WHEN a MockAttempt is finalized, the mock service shall persist total and per-TopicModule scores before returning results.
- **E04-REQ-04 — Weak-Topic Breakdown:** WHEN a Student views a completed MockAttempt, the mock UI shall display per-TopicModule accuracy and flagged weak topics.
- **E04-REQ-05 (OKR-3) — Weak-Topic Flagging:** WHEN a MockAttempt is finalized with weak TopicModules, the mock service shall record a WeakTopicFlag for each and send it to the roadmap service.
- **E04-REQ-06 — No AI Help During a Live Mock:** WHILE a Student has an in-progress MockAttempt, the AI tutor service shall refuse questions with a mock-in-progress message.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Student launches and completes a server-timed PrepInsta-style MockAssessment | E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-06 | INV-1, INV-3, INV-4 | — |
| **S2** | Student views topic-level breakdown and auto-queues weak topics into Roadmap | E04-REQ-04, E04-REQ-05 | INV-3 | OKR-3 |

## Done when

- Server-authoritative timer (`AD-4`) enforces `INV-4` and auto-locks expired `MockAttempt`s.
- Completed mocks compute topic-level scores and flag weak `TopicModule`s in the student's `Roadmap`.

## Boundaries

- Non-goal: Live proctored university/employer exams.

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Invariants and decisions](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#invariants-and-decisions)

## Notes

- Decision (2026-12-05, delegated): Mock edge rules (answer autosave, one in-progress attempt, 5-second grace, lazy finalization, snapshot at start) follow Architecture Spine AD-10.
- Decision (2026-12-05, delegated): `E04` raises WeakTopicFlags; `E02` re-prioritizes the Roadmap, so 4.2 waits on 2.2 (initiative Notes A4).
- Decision (2026-12-05, delegated): The AI tutor refuses questions during a live mock; this lands with 4.1 because `E06` can ship earlier (initiative Notes A5).
- Decision (2026-12-05, delegated): 4.1 seeds MockAssessment templates and questions from original or openly licensed content, reusing the TopicModule taxonomy; answer keys stay unreadable to students (Architecture Spine AD-8, AD-15).
