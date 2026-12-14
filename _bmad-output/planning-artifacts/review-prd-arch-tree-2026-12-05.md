---
title: "PrepFlow — Review of PRD, Architecture Spine and Ticket Tree"
date: 2026-12-05
reviewed:
  - _bmad-output/prd-prepflow/prd-prepflow.md
  - _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md
  - _bmad-output/initiative-prepflow/ (initiative, 6 epics, tickets.toml files, story 1.1)
lenses: [tree-validation (Tree, Dependencies, Set), adversarial, edge-case-hunter, structure]
status: resolved
---

# PrepFlow — Review of PRD, Architecture Spine and Ticket Tree

Four independent reviews ran on 2026-12-05. Findings below are merged and de-duplicated; where several reviews raised the same issue, the tag lists all of them (TV = tree validation, ADV = adversarial, EC = edge-case, STR = structure). Spot-checked against the files: AD-3/AD-6 map drift, wrong contract paths, E01 invariant rewording and the 6.1 prerequisite are confirmed.

Each item is sorted by who must act:

- **A — Product decisions** (the user decides; nothing can be fixed until then)
- **B — Architecture gaps** (Winston updates the Architecture Spine)
- **C — Ticket-tree fixes** (Sofia, mechanical)
- **D — Document structure** (John for the PRD, Winston for the Spine)

## A — Product decisions

| # | Decision | Why it matters | Raised by |
|---|---|---|---|
| A1 | **How the diagnostic feeds ReadinessScore.** Store diagnostic answers as attempts (e.g. `PracticeAttempt` with source `diagnostic`), or have E01 produce a skill profile only and leave ReadinessScore `uncalibrated` until real practice. Also: do self-ratings (skip path) ever feed the score? | INV-2 says the score comes *only* from PracticeAttempts and MockAttempts; E01 rewrote INV-1 and INV-2 to say "diagnostic". As written, the E01 baseline either breaks INV-2 or cannot be reproduced by E05. | TV, ADV, EC |
| A2 | **Where the topic list comes from for the diagnostic.** Move the Striver/PrepInsta taxonomy seed into story 1.2, or let 1.2 rate a fixed list that 2.1 maps later. | 1.2 must score gaps against canonical TopicModule IDs (AD-6), but 2.1 creates them and runs after 1.2. | TV |
| A3 | **ReadinessScore formula: who decides it, and by when** (PRD OQ-4). | E01 already "computes" a baseline, but the formula is deferred to E05. Also, no E05 story shows the *current* score (only the history curve), yet UJ-1 step 5 needs it. | TV, ADV, EC |
| A4 | **Who owns queuing weak topics into the Roadmap:** E02 (story 2.2) or E04 (story 4.2)? | E02-REQ-05 and E04-REQ-05 describe the same behavior; 2.2's check needs mock data that only exists after 4.1. | TV, ADV |
| A5 | **AI chatbot during a live mock:** block, hint-only, or allow. | Otherwise students can paste mock questions into the chatbot, undermining INV-4 and weak-topic accuracy. | ADV, EC |
| A6 | **Content sourcing** (PRD OQ-3): Striver/PrepInsta/LeetCode as structural references only, with original or openly licensed problem text carrying a `source`/`license` field? | The seed folder is named after proprietary sources; an agent may copy their problems. Takedown/ToS risk. | ADV |
| A7 | **Code runner in E03** (OQ-ARCH-1): live sandbox, or self-check first. If self-check, how self-reported solves count toward readiness. | E03 and readiness math are blocked or guessed until then. | ADV, TV |
| A8 | **Target tracks in v1** (OQ-1). | Needed before 1.2 is refined. | TV, ADV |
| A9 | **Student data rights:** account deletion, AI chat log retention, pseudonymous telemetry (India DPDP Act 2023). | Retrofitting cascading deletes across six modules later is costly. | ADV, EC |
| A10 | **Free-tier operating limits:** custom SMTP for confirmation emails (Supabase's built-in mailer allows only a few emails per hour — **affects story 1.1**); Supabase free projects pause after inactivity; Vercel Hobby is non-commercial only; Google AI Studio free tier may use inputs to improve products (privacy notice, no PII to Gemini). | Signups can stall on confirmation emails at pilot scale; the "$0/month" claim has hidden conditions. | ADV, EC |
| A11 | **Same email via password and Google:** link the accounts (verified emails only) or keep them separate. **Affects story 1.1.** | Duplicate accounts split progress, or an unverified signup takes over an OAuth account. | EC |
| A12 | **Can unverified students use anything?** (Story 1.1 already blocks the workspace — confirm that is the rule everywhere.) | Throwaway unverified accounts would each get AI quota. | EC |
| A13 | **E06's OKR claims.** E06-REQ-01 claims OKR-1 and OKR-2, but neither is measured from chatbot activity. Add a chatbot measurement or drop the claim. The PRD OKR table also omits E06 where the initiative adds it. | OKR ownership disagrees across PRD, initiative and epics. | TV, STR |
| A14 | **Story 6.1 (chatbot) prerequisites.** Its topic-grounding requirement (E06-REQ-02) needs TopicModule and PracticeItem pages (2.2, 3.2), but it only waits on 1.1. Split grounding into a later story, or make 6.1 wait on 3.2. | 6.1 cannot be finished as ordered. | TV |
| A15 | **Story 1.1 assumptions:** logout in scope; telemetry stored in a Postgres table for now. | Must become dated decisions before 1.1 is refined. | TV |

## B — Architecture gaps (Architecture Spine)

| # | Gap | Proposed rule | Raised by |
|---|---|---|---|
| B1 | **INV-3 audit has no mechanism.** RLS returns empty rows silently, so nothing detects or logs a cross-student read. | New AD: server modules check ownership explicitly and write `authz_denied` to an append-only audit table (service-role insert only). Story 1.1 builds it. | TV, ADV, EC |
| B2 | **Students can write their own attempts directly** through the Supabase REST API with the public key, bypassing server timers and streak logic. | RLS on attempt/score tables: students get SELECT only; all writes go through server actions or SECURITY DEFINER functions. | ADV |
| B3 | **Answer keys and solutions are readable from the browser.** | Keep answer keys in separate tables with no client SELECT policy; score on the server; reveal solutions after an attempt. RLS on content tables too. | ADV, EC |
| B4 | **Service-role key has no usage boundary** (it bypasses RLS). | Allowed only in one admin module (seed, audit, scoring), enforced by a lint rule. Each module owns its tables (makes AD-1 enforceable). | ADV, EC |
| B5 | **AI rate limiting "in DB/memory" does not work on serverless**, and per-student caps ignore the project-wide free-tier quota. | Postgres counters updated atomically; a global per-minute and per-day budget checked first; daily reset aligned to Google's reset; every Gemini failure (429, 5xx, timeout, safety block, empty) mapped to a typed fallback without using up quota. | ADV, EC |
| B6 | **Mock timer behavior is undefined at the edges.** | Autosave each answer; finalize expired attempts lazily on read (or a scheduled sweep); one rule for late submits (grace period, DB clock); only one in-progress attempt per mock; snapshot time limit and questions at start. | ADV, EC |
| B7 | **Duplicate submissions on retry** inflate scores and graphs. | Client idempotency key with a unique constraint. | EC |
| B8 | **Streak day is undefined.** | Store `students.timezone` once (browser zone, fallback `Asia/Kolkata`), change only via settings; streak day = local date of *completed* attempts, computed on the server and never recomputed for past days; define what counts as a qualifying day. | ADV, EC |
| B9 | **Missing nouns and states.** | Per-student topic progress (`RoadmapItem`/`StudentTopicProgress`) instead of state on shared TopicModule; `WeakTopicFlag` (makes OKR-3 measurable); `ReadinessSnapshot` history for the Trajectory graph; one active TargetGoal per student; target date must be in the future, plus an expired state; transitions for Student `paused` and ReadinessScore `stale`; handling for archived items and retired mocks. | ADV, EC |
| B10 | **Telemetry has no store, schema or event list**, and the PRD counter-metrics need events nobody emits (`onboarding_started`, active time per item). | New AD: one `events` table and a fixed event catalogue; name E01 as the owner. | TV, ADV |
| B11 | **Next.js 16 renamed `middleware.ts` to `proxy.ts`.** The Spine still prescribes middleware. **Affects story 1.1.** | Scaffold `src/proxy.ts` calling a Supabase `updateSession()` helper. | ADV |
| B12 | **`latest` versions** for Tailwind, Recharts and `@google/genai`. shadcn charts depend on a specific Recharts major. | Pin exact versions; install charts only via the shadcn MCP so the registry's pins win. | ADV |
| B13 | **No enforceable UI uniformity rule.** | New AD: every screen composes only shadcn components installed via the shadcn MCP; custom pieces (streak calendar, mock timer, code editor shell) built from shadcn primitives and theme tokens; no other UI libraries; link the UX system in `ux-system-prepflow/`. | ADV |
| B14 | **Student row creation for OAuth signups** is unspecified. | Trigger on new auth user creates the `students` row; the app handles a missing row. | EC |
| B15 | **Contract paths point to folders that do not exist** (`_bmad-output/epic-01-onboarding/…`). | Use `_bmad-output/initiative-prepflow/tickets/epic-<slug>/contract.md`. | ADV |
| B16 | **Storage cap / paused database.** | On write failure return `ok: false`; never show success optimistically (INV-1). Monitor DB size. | EC |

## C — Ticket-tree fixes (Sofia)

| # | Fix | Raised by |
|---|---|---|
| C1 | Initiative OKR table: add E02 to OKR-3 owners; record a dated decision for adding E06 to OKR-1/OKR-2 (pending A13). | TV |
| C2 | Carry PRD OQ-3 (content) and OQ-4 (readiness formula) into the initiative Notes. | TV |
| C3 | Mark open questions as unknowns on the stories that wait on them: 1.2 (OQ-1, OQ-4), 3.1 (OQ-3), 3.2 (OQ-ARCH-1), 5.2 (OQ-4). | TV |
| C4 | Note on every UI story that it must cite DESIGN.md (per the 2026-12-05 decision). | TV |
| C5 | Add a telemetry touch point (owner E01) to the initiative Boundaries. | TV |
| C6 | Add a Notes section to each epic recording its cross-epic sequencing (2.1→1.2, 4.1→3.1, 4.2→2.2, 6.1→1.1). | TV |
| C7 | E01: restore INV-1 and INV-2 to the initiative wording; state diagnostic durability as an E01 requirement (wording depends on A1). | TV |
| C8 | Say who seeds MockAssessment templates and questions in story 4.1. | TV |
| C9 | Tighten verify lines that cannot be checked: 6.1 "grounded", 5.1 "immediately", 5.3 "accurately shows", 3.1 "filters accurately", 1.2 "computes the initial ReadinessScore". | TV |
| C10 | Consider splitting large stories: 1.1 (audit log and telemetry out), 4.1 (seeding out), 3.2 (MCQ vs coding). | TV |
| C11 | Story 1.1: change "Next.js middleware" to app-level wording (B11); add rules from A10–A12 and B1 once decided. | ADV, EC |

## D — Document structure

| # | Fix | Owner | Raised by |
|---|---|---|---|
| D1 | AD "Binds" lines and the Capability map have drifted: AD-3 binds E04 and AD-6 binds E05, but the map omits both. Keep one source. | Winston | STR (confirmed) |
| D2 | OKR→epic mapping appears three times in the PRD and disagrees (E06 missing from the OKR table). Keep one source. | John | STR |
| D3 | PRD OQ-2 is answered by the Spine; mark it resolved. PRD seams still say "Clerk/Auth0/Supabase Auth" as an assumption — update to Supabase Auth (AD-2), Google-only OAuth, email confirmation required. | John | STR, ADV |
| D4 | The UI stack is stated five times across both docs; keep it in the Spine's Stack section. | John, Winston | STR |
| D5 | Spine: front-load the paradigm and the $0 free-tier constraint; reference OKRs by ID instead of copying thresholds; drop the duplicate ERD (it already drifted: "includes" vs "orders"); keep one statement of AI quota rules (AD-5). | Winston | STR |
| D6 | Spine: rename "Invariants and decisions" to "Architecture decisions"; give every AD the same fields (AD-3, AD-4, AD-6 lack Why and status); merge OQ-ARCH-1 into the deferred table. | Winston | STR |
| D7 | PRD: define shared nouns before invariants; move "Recommended first epic" to the top of the Epic map; add a Risks heading; cut "modeled on…" from Scope (kept in epic notes). | John | STR |

## Resolution (2026-12-05)

The user delegated every decision to Sofia. All findings are resolved:

- **A1–A15** → decisions A1–A16 in the initiative Notes (A16 adds the story-size split).
- **B1–B16, D1, D4–D6** → Architecture Spine v1.1.0: AD-5 extended, AD-4 narrowed, new AD-7 to AD-15, extended data model, operations risk table, fixed contract paths and capability map.
- **D2, D3, D4, D7** → PRD v1.6.0.
- **C1–C11** → ticket tree: E01 gains stories 1.3 (taxonomy seed), 1.4 (account deletion) and 1.5 (audit log and telemetry) in build order 1.1, 1.5, 1.3, 1.2, 1.4; E06 gains 6.3 (topic grounding) and now waits on E03; every UI story notes DESIGN.md; every epic has a Notes section with its sequencing decisions; vague verify lines rewritten. Open questions OQ-1, OQ-3, OQ-4 and OQ-ARCH-1 were decided, so no unknowns were needed.

Interpretations to keep an eye on: AD-9 counts unattempted TopicModules on the active Roadmap as 0; AD-5's fallback error codes are new names; the stack's pinned versions were not re-checked.

