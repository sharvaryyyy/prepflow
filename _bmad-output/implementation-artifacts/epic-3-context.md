# Epic 3 Context: Practice Workspace & Submission Tracking

<!-- Compiled from planning artifacts. Edit freely. -->

## Goal

Provide curated DSA, Core CS, and Aptitude `PracticeItem`s linked to the 19 canonical `TopicModule`s (`AD-6`, `AD-15`), let students filter and browse problems by topic, LeetCode-style difficulty, and solve status (`/practice`), and deliver durable hint-assisted solving with server grading and self-check coding execution (`/practice/[id]`) generating attempts & telemetry (`INV-1`, `INV-3`, `OKR-1`, `OKR-2`, `OKR-3`).

## Stories

- Story 3.1: Student browses curated problems by topic and LeetCode-style difficulty
- Story 3.2: Student solves a practice item with hints and durably saves attempt

## Requirements & Constraints

- **Curated Content & Provenance (`E03-REQ-01`, `AD-6`, `AD-15`):** All `PracticeItem`s reference canonical published `TopicModule`s and carry explicit `source` and `license` fields (original or openly licensed; no copied text/solutions). Reference keys/solutions stay strictly in `practice_item_answer_keys` with zero `authenticated` `SELECT` access (`AD-8`).
- **Solve Status & Isolation (`E03-REQ-02`, `INV-3`, `AD-7`):** Derive solve status (`solved`, `attempted`, `unsolved`) strictly from the authenticated student's own `practice_attempts`; enforce `assertStudentOwnership` (`authz_denied` in `audit_events`) on cross-student reads by attempt ID.
- **Durability & Coding Self-Check (`INV-1`, `AD-9`, `Story 3.2`):** Server-grade MCQ/concept answers and record coding solves as `is_self_reported = true` (half weight in `AD-9` ReadinessScore), persisting attempts + telemetry before returning confirmation.
- **Scope Boundary:** Story 3.1 covers the curated non-diagnostic seed bank (38 items across 19 topics + answer keys), catalog filtering queries, `/practice` UI with shadcn `Table` + filters + URL query params, Sidebar/TopBar nav, and `/roadmap` `"Practice this topic"` links; Story 3.2 handles hints, `/practice/[id]`, and submission actions.
