---
type: initiative
title: "PrepFlow — Student Placement Preparation Platform"
okrs: ["OKR-1", "OKR-2", "OKR-3"]
sources: ["_bmad-output/planning-artifacts/prds/prd-prepflow-2026-12-05/prd.md"]
companions: ["_bmad-output/planning-artifacts/architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md", "_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/ux-system-prepflow.md", "_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md", "_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md"]
risk: medium
---

# PrepFlow — Student Placement Preparation Platform

## Description

PrepFlow is a web-first placement preparation platform for students, unifying structured roadmaps (Striver's A-Z Sheet for DSA, `prepinsta.com` for Aptitude and Core CS), LeetCode-style practice, timed mocks, readiness/streak/trajectory analytics, and a free-tier Google AI Studio help chatbot. Built on the finalized [PrepFlow PRD](prds/prd-prepflow-2026-12-05/prd.md) and [Architecture Spine](architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md).

## Outcome

Students turn scattered daily preparation into a structured, measurable placement journey with clear readiness signals and weak-topic recovery before campus and off-campus drives.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry (`PracticeAttempt` / `MockAttempt` timestamps), weekly | E02, E03, E05 |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics (`Student` created → first `PracticeAttempt`), weekly | E01, E03 |
| OKR-3 | % of mock-flagged weak topics with ≥ 1 follow-up practice within 7 days | N/A (new) | 40% | 60% | 80% | `WeakTopicFlag` to `PracticeAttempt` join, bi-weekly | E02, E03, E04, E05 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Goal & Baseline Calibration (Auth, Onboarding & Diagnostic) | E01 (`epic-onboarding-diagnostic`) | OKR-2 |
| CAP-2 | Adaptive Placement Roadmap (Striver A-Z + PrepInsta taxonomy) | E02 (`epic-learning-roadmaps`) | OKR-1, OKR-3 |
| CAP-3 | Guided Practice Workspace (LeetCode-style difficulty & attempts) | E03 (`epic-practice-workspace`) | OKR-1, OKR-2, OKR-3 |
| CAP-4 | Timed Mock Assessments & Weak-Topic Recovery | E04 (`epic-timed-mocks`) | OKR-3 |
| CAP-5 | Readiness Dashboard, Daily Streak, Trajectory & Progress Graphs | E05 (`epic-readiness-dashboard`) | OKR-1, OKR-3 |
| CAP-6 | AI Prep Help Chatbot (Google AI Studio free tier) | E06 (`epic-ai-help-chatbot`) | — (supports engagement; A13) |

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
- Touch point: Telemetry events table and authorization audit log — shared by all epics; owner: `E01` (story 1.5).
- Touch point: Canonical TopicModule taxonomy seed — owner: `E01` (story 1.3); read by `E02`–`E05`.
- Touch point: Code Execution Sandbox (`code-runner.ts` adapter) — stub in v1 (self-check, A7); owner: `E03`.

## References

- [prd — _bmad-output/planning-artifacts/prds/prd-prepflow-2026-12-05/prd.md](prds/prd-prepflow-2026-12-05/prd.md)
- [companion — _bmad-output/planning-artifacts/architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md](architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md)
- [ux — _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/ux-system-prepflow.md](ux-designs/ux-prepflow-2026-12-05/ux-system-prepflow.md)
- [design — _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md](ux-designs/ux-prepflow-2026-12-05/DESIGN.md)
- [experience — _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md](ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md)

## Notes

- Decision (2026-12-05): Every PrepFlow screen uses shadcn/ui components installed through the shadcn MCP and follows one project design system (DESIGN.md, by the UX designer); no screen invents its own styles or components. Every UI story cites that DESIGN.md.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A1 Diagnostic and ReadinessScore.** The baseline diagnostic is a seeded set of diagnostic PracticeItems; each answer is stored as a PracticeAttempt with source `diagnostic`, so the initial ReadinessScore satisfies INV-2 unchanged. If a Student skips, self-ratings are stored only as a skill profile that orders the Roadmap; they never feed the ReadinessScore, which stays `uncalibrated` until the Student has 5 scored attempts.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A2 Taxonomy first.** Seeding the canonical TopicModule taxonomy and the diagnostic item set moves into E01 (story 1.3, built before 1.2). E02 orders Roadmaps over that taxonomy instead of creating it.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A3 ReadinessScore v1 formula** is fixed in the Architecture Spine (AD-9): difficulty-weighted accuracy per TopicModule over the last 30 days of scored attempts, averaged across the active Roadmap's TopicModules, scaled 0–100. E05 may tune weights, not the inputs. E05 also shows the current score (E05-REQ-07).
- Decision (2026-12-05, made by Sofia under the user's delegation): **A4 Weak topics.** E04 creates WeakTopicFlags from finalized MockAttempts and calls the roadmap service; E02 owns re-prioritization (E02-REQ-05), verified in 2.2 with seeded flags so it does not wait on mocks.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A5 No AI help during a live mock.** While a Student has an in-progress MockAttempt, the AI tutor refuses questions with a clear message (E04-REQ-06, story 4.1).
- Decision (2026-12-05, made by Sofia under the user's delegation): **A6 Content sourcing (closes OQ-3).** Striver's A-Z Sheet, `prepinsta.com` and LeetCode are structural references only. No problem text, solutions or question banks are copied. Seed content is original or openly licensed and every TopicModule, PracticeItem and mock question carries `source` and `license` fields.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A7 Code practice in v1 (closes OQ-ARCH-1).** Self-check, no live sandbox: the Student reads the test cases, reveals the reference solution and marks the item solved; the attempt is stored with verification `self_reported` and counts at half weight in the ReadinessScore. The `code-runner.ts` adapter stays a stub.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A8 Target tracks in v1 (closes OQ-1).** Software engineering / tech roles only, matching the PRD's primary user.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A9 Student data rights.** A Student can delete their account, which removes all of their records (story 1.4). AI chat prompts are not stored beyond 30 days. Telemetry stores the Student id and event properties only, never name or email.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A10 Free-tier operations.** Confirmation emails go through a free-tier transactional email provider configured as Supabase custom SMTP (a story 1.1 person step). Vercel Hobby and Supabase Free are accepted while PrepFlow is a non-commercial pilot; revisit before any monetization or when the pilot needs no inactivity pauses. Gemini prompts never include a Student's name or email, and the chat UI shows a short privacy notice.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A11 One account per email.** A Google login with the same verified email links to the existing account (Supabase identity linking); unverified emails are never linked.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A12 Unverified students** cannot reach any protected route or server action until they confirm their email.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A13 E06 owns no OKR.** The chatbot supports engagement but no OKR is measured from chat activity, so E06 claims none; OKR-1 and OKR-2 owners are as in the PRD.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A14 Chatbot split.** Story 6.1 is the plain server-proxied chat; topic-grounded questions (E06-REQ-02) move to story 6.3, after 3.2. The E06 epic therefore waits on E03; it owns no OKR (A13), so nothing is lost by building it later.
- Decision (2026-12-05, made by Sofia under the user's delegation): **A15 Story 1.1 assumptions confirmed.** Logout is in scope; telemetry events live in one Postgres events table (AD-11).
- Decision (2026-12-05, made by Sofia under the user's delegation): **A16 Story sizes.** The authorization audit log and activation telemetry split out of 1.1 into story 1.5 (built right after 1.1). 4.1 keeps mock seeding; 3.2 stays whole now that coding is self-check.
- Decision (2026-12-10): The design system is settled: [DESIGN.md](ux-designs/ux-prepflow-2026-12-05/DESIGN.md) owns tokens, theme and components, and [EXPERIENCE.md](ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md) owns surfaces, states, wording and flows. Every UI story cites both by section.
- Decision (2026-12-10, user): **A17 Student display name.** Email signup asks for a required first name, and the Student record stores it as a display name. Google sign-in fills it from the Google profile. The name never goes into telemetry or Gemini prompts (A9, A10).
- Review: findings and their resolution are in [review-prd-arch-tree-2026-12-05.md](review-prd-arch-tree-2026-12-05.md).
