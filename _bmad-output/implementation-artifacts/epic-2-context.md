# Epic 2 Context: Structured Learning Roadmaps

<!-- Compiled from planning artifacts. Edit freely. -->

## Goal

Generate and maintain an ordered, milestone-based `Roadmap` of `RoadmapItem`s over the 19 published canonical `TopicModule`s (11 DSA, 4 Core CS, 4 Aptitude seeded in Epic 1 Story 1.3), tailored to the student's active `TargetGoal` and baseline calibration (diagnostic gaps, self-rated `SkillProfile`, or canonical default order), and surface progress & `WeakTopicFlag` recovery in the app.

## Stories

- Story 2.1: Generate personalized Roadmap over the canonical taxonomy
- Story 2.2: Student views roadmap milestones and weak-topic priority updates

## Requirements & Constraints

- **Canonical Taxonomy Reuse (`E02-REQ-01`, `AD-6`, `AD-15`):** All `RoadmapItem`s reference published, non-archived `TopicModule` IDs seeded by `E01`. Per-student milestone state (`position`, `status`, `priority_source`) lives on `roadmap_items`, never on `topic_modules`.
- **Personalized Ordering (`E02-REQ-02`, `E02-REQ-03`, `E02-REQ-06`):** Order `RoadmapItem`s by diagnostic gaps (`diagnostic` source `PracticeAttempt`s) when calibrated, by `SkillProfile` (`dsa`, `core_cs`, `aptitude`) when diagnostic was skipped, or by tier-tailored canonical foundation-to-advanced order when no profile exists yet.
- **Isolation & Durability (`INV-1`, `INV-3`, `AD-2`, `AD-7`, `AD-8`):** `SELECT`-only RLS for `authenticated` (`auth.uid() = student_id`) on `roadmaps` and `roadmap_items`; writes execute only via `SECURITY DEFINER` RPCs; explicit `assertStudentOwnership` checks log `authz_denied` to `audit_events` on cross-student/invalid ID lookups; `ON DELETE CASCADE` to `students` / `target_goals` (`AD-14`).
- **Scope Boundary:** Story 2.1 covers schema, prioritization engine, automatic/idempotent generation hooks, ownership-checked read/ensure services, and a `"Your roadmap"` summary preview on `/workspace`; full `/roadmap` UI, Sidebar `"Roadmap"` link, and `WeakTopicFlag` queue live in Story 2.2.
