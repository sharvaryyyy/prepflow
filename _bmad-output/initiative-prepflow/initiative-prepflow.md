---
type: initiative
title: "PrepFlow — Student Placement Preparation Platform"
okrs: ["OKR-1", "OKR-2", "OKR-3"]
sources: ["_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
risk: medium
---

# PrepFlow — Student Placement Preparation Platform

## Description

PrepFlow is a web-first placement preparation platform for students, unifying structured roadmaps (Striver's A-Z Sheet for DSA, `prepinsta.com` for Aptitude and Core CS), LeetCode-style practice, timed mocks, readiness/streak/trajectory analytics, and a free-tier Google AI Studio help chatbot. Built on the finalized [PrepFlow PRD](_bmad-output/prd-prepflow/prd-prepflow.md) and [Architecture Spine](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md).

## Outcome

Students turn scattered daily preparation into a structured, measurable placement journey with clear readiness signals and weak-topic recovery before campus and off-campus drives.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry (`PracticeAttempt` / `MockAttempt` timestamps), weekly | E02, E03, E05, E06 |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics (`Student` created → first `PracticeAttempt`), weekly | E01, E03, E06 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | `MockAttempt` weak-tag to `PracticeAttempt` join, bi-weekly | E03, E04, E05 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Goal & Baseline Calibration (Auth, Onboarding & Diagnostic) | E01 (`epic-onboarding-diagnostic`) | OKR-2 |
| CAP-2 | Adaptive Placement Roadmap (Striver A-Z + PrepInsta taxonomy) | E02 (`epic-learning-roadmaps`) | OKR-1, OKR-3 |
| CAP-3 | Guided Practice Workspace (LeetCode-style difficulty & attempts) | E03 (`epic-practice-workspace`) | OKR-1, OKR-2, OKR-3 |
| CAP-4 | Timed Mock Assessments & Weak-Topic Recovery | E04 (`epic-timed-mocks`) | OKR-3 |
| CAP-5 | Readiness Dashboard, Daily Streak, Trajectory & Progress Graphs | E05 (`epic-readiness-dashboard`) | OKR-1, OKR-3 |
| CAP-6 | AI Prep Help Chatbot (Google AI Studio free tier) | E06 (`epic-ai-help-chatbot`) | OKR-1, OKR-2 |

## Invariants

- **INV-1 — Progress Durability:** The PrepFlow platform shall persist every submitted PracticeAttempt and MockAttempt before returning a completion confirmation to the Student.
- **INV-2 — Readiness Traceability:** The PrepFlow platform shall compute every ReadinessScore solely from recorded PracticeAttempts and MockAttempts.
- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.
- **INV-4 — Timed Mock Integrity:** WHILE a MockAssessment is active, the PrepFlow platform shall enforce the configured time limit on the server and lock submissions upon expiry.
- **INV-5 — AI Key & Free-Tier Quota Protection:** The PrepFlow platform shall proxy all Google AI Studio API requests through the server and enforce per-student rate limits within free-tier quotas.

## Done when

- All six epics (`E01`–`E06`) ship end-to-end on the Next.js 16 + `shadcn/ui` + Supabase stack with `INV-1`–`INV-5` enforced.
- Funnel and engagement telemetry proves `OKR-1` (≥ 35% Passable / 55% Good), `OKR-2` (≥ 60% Passable / 75% Good), and `OKR-3` (≥ 40% Passable / 60% Good) can be measured from production events.
- Integrated end-to-end verification confirms a student logs in, completes diagnostic, receives a roadmap, solves practice items, takes a timed mock, views streak/trajectory/progress graphs, and queries the AI chatbot within free-tier limits.

## Boundaries

- Non-goal: Recruiter job board or hiring marketplace.
- Non-goal: Live proctored university/employer examination software.
- Non-goal: Paid 1:1 human tutoring marketplace.
- Touch point: Supabase Auth + PostgreSQL (RLS) — auth & data persistence; owner: `E01` (substrate) / all epics.
- Touch point: Google AI Studio (Gemini API free tier) — server-proxied student Q&A; owner: `E06`.
- Touch point: Code Execution Sandbox (`code-runner.ts` adapter) — optional/deferred runner seam; owner: `E03`.

## References

- [prd — _bmad-output/prd-prepflow/prd-prepflow.md](_bmad-output/prd-prepflow/prd-prepflow.md)
- [companion — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md)

## Notes

- Decision (2026-12-05): Every PrepFlow screen uses shadcn/ui components installed through the shadcn MCP and follows one project design system (DESIGN.md, by the UX designer); no screen invents its own styles or components. Every UI story cites that DESIGN.md.
- Open question: Code execution in `E03` (`OQ-ARCH-1`) — live free-tier sandbox (e.g., Piston) vs. guided self-check + MCQs first; owner: User, needed by `E03` inception.
- Open question: Target tracks in v1 (`OQ-1`) — SWE/Tech only vs. broader campus tracks; owner: User, needed before `E01`/`E02` story refinement.
