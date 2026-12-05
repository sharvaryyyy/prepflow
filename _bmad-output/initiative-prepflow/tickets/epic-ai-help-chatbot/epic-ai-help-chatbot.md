---
type: epic
title: "AI Prep Help Chatbot"
parent: "initiative-prepflow"
covers: ["CAP-6"]
okrs: ["OKR-1", "OKR-2"]
invariants: ["INV-3", "INV-5"]
sources: ["_bmad-output/initiative-prepflow/initiative-prepflow.md", "_bmad-output/prd-prepflow/prd-prepflow.md"]
companions: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: ["epic-onboarding-diagnostic"]
refined: true
risk: medium
---

# AI Prep Help Chatbot

## Description

Provides a server-proxied AI placement prep help chatbot using `@google/genai` (Google AI Studio API free tier) for concept explanations, problem hints, and roadmap navigation, protected by per-student rate limits.

## Outcome

A logged-in student asks a placement prep question and receives grounded guidance without exposing the API key or exhausting free-tier quotas.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % of weekly active students completing ≥ 4 study days/week | N/A (new) | 35% | 55% | 75% | Event telemetry, weekly | S1 |
| OKR-2 | % of new signups completing diagnostic + first practice item within 24h | N/A (new) | 60% | 75% | 90% | Funnel analytics, weekly | S1 |

## Invariants

- **INV-3 — Student Data Isolation:** IF a Student requests preparation records belonging to another Student, THEN the PrepFlow platform shall deny access and record an authorization audit event.
- **INV-5 — AI Key & Free-Tier Quota Protection:** The PrepFlow platform shall proxy all Google AI Studio API requests through the server and enforce per-student rate limits within free-tier quotas.

## Requirements

- **E06-REQ-01 (OKR-1, OKR-2) — Server-Proxied AI Help Chat:** WHEN an authenticated Student submits a placement prep question, `/api/ai/chat` shall call `@google/genai` server-side and return a grounded response.
- **E06-REQ-02 — Topic Context Grounding:** WHEN a Student asks from a TopicModule or PracticeItem page, the AI tutor service shall attach that item's non-sensitive context to the prompt.
- **E06-REQ-03 — Per-Student Free-Tier Rate Limit:** IF a Student exceeds the configured per-minute or daily request cap, THEN `/api/ai/chat` shall reject the request with HTTP `429` and remaining cooldown.
- **E06-REQ-04 — Graceful Quota Fallback:** IF Google AI Studio returns a free-tier quota error, THEN the chatbot UI shall display a clear fallback message without interrupting practice.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Server-proxied Google AI Studio chatbot UI with topic context | E06-REQ-01, E06-REQ-02 | INV-3, INV-5 | OKR-1, OKR-2 |
| **S2** | Per-student free-tier rate limiting and graceful quota fallback | E06-REQ-03, E06-REQ-04 | INV-5 | — |

## Done when

- `/api/ai/chat` proxies `@google/genai` server-side with `GEMINI_API_KEY` (`AD-5`), enforces per-student rate limits, and degrades gracefully when free-tier quota is reached.

## Boundaries

- Non-goal: Automated grading of code submissions or AI resume/voice interviews (deferred post-v1).

## References

- [parent — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Capabilities](_bmad-output/initiative-prepflow/initiative-prepflow.md#capabilities)
- [architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section AI and probabilistic boundaries](_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md#ai-and-probabilistic-boundaries)
