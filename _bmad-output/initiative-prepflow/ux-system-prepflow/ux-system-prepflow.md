---
title: "PrepFlow — System UX Design"
template: ux-system
status: final
created: 2026-12-05
updated: 2026-12-06
companions: [DESIGN.md, EXPERIENCE.md]
sources:
  - _bmad-output/initiative-prepflow/initiative-prepflow.md
  - _bmad-output/initiative-prepflow/tickets/epic-onboarding-diagnostic/tickets/story-student-signs-up-and-logs-in-via-supabase-auth.md
  - _bmad-output/prd-prepflow/prd-prepflow.md
  - _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md
---

# PrepFlow — System UX Design

## Table of Contents

- [Design brief and foundation](#design-brief-and-foundation) — stack, posture, form factor
- [Visual identity and tokens](#visual-identity-and-tokens) — Study notebook palette, Lexend, radius
- [Information architecture](#information-architecture) — routes, shell, breakpoints
- [Component and state patterns](#component-and-state-patterns) — shadcn inventory, states
- [Interaction and accessibility](#interaction-and-accessibility) — voice, keyboard, AA floor
- [Key system flows](#key-system-flows) — story 1.1 auth flows
- [Artifacts and handoffs](#artifacts-and-handoffs) — direction canvas
- [Open questions](#open-questions)

## Design brief and foundation

The two contracts are [DESIGN.md](DESIGN.md) (visual tokens and the shadcn theme) and [EXPERIENCE.md](EXPERIENCE.md) (behavior). Sources: [initiative](../initiative-prepflow.md), [story 1.1](../tickets/epic-onboarding-diagnostic/tickets/story-student-signs-up-and-logs-in-via-supabase-auth.md), PRD and architecture spine.

- Form factor: responsive web, laptop-first, works on phones. No native app.
- Posture: shadcn/ui component-library delta. Every primitive is installed via the shadcn MCP; this system sets the theme plus a short list of composed PrepFlow pieces. It establishes PrepFlow's brand layer; there is no prior brand kit.
- Modes: light and dark both ship (confirmed by the user, 2026-12-05).

## Visual identity and tokens

Direction **D, Study notebook**, picked 2026-12-05: graph-paper ground, ink-blue action color (#1B3FA0, night #8FA8FF), and a highlighter yellow (#FFE45C / #FFF1A8) used only for the one "now" thing on a screen. Lexend for all UI, JetBrains Mono for code. `--radius` 0.5rem, hairline borders, no card shadows. Every text and control pair checked for AA in both modes ([DESIGN.md#colors](DESIGN.md#colors)). Two changes from the mockup: borders went from 1.5px to the shadcn default 1px so components stay stock, and input borders were darkened to meet 3:1.

## Information architecture

Routes, layouts (Auth / App shell / Focus) and breakpoints are in [EXPERIENCE.md#information-architecture](EXPERIENCE.md#information-architecture). The sidebar shows only surfaces that have shipped. Story 1.1 ships `/login`, `/signup`, `/check-email`, the auth callbacks, and the `/workspace` placeholder with the account menu (theme switch and sign out).

## Component and state patterns

The shadcn inventory per epic and the allowed edits are in [DESIGN.md#components](DESIGN.md#components): the only edit to an installed file is Card radius/shadow. Composed pieces: auth layout, app sidebar, Google button, streak chip, next-step card. Behavior rules are in [EXPERIENCE.md#component-patterns](EXPERIENCE.md#component-patterns). Loading, empty, error, saving (`INV-1`), not-found-as-denial (`INV-3`), offline and session-expired states are in [EXPERIENCE.md#state-patterns](EXPERIENCE.md#state-patterns).

## Interaction and accessibility

Voice: a calm senior; plain, kind, no hype or emoji ([EXPERIENCE.md#voice-and-tone](EXPERIENCE.md#voice-and-tone)). Keyboard-complete, focus moves to the page h1 or the first invalid field, reduced-motion respected, no stacked modals ([EXPERIENCE.md#interaction-primitives](EXPERIENCE.md#interaction-primitives)). WCAG 2.2 AA floor for contrast and keyboard use (confirmed 2026-12-06; no formal audit) ([EXPERIENCE.md#accessibility-floor](EXPERIENCE.md#accessibility-floor)).

## Key system flows

Three flows for story 1.1 ([EXPERIENCE.md#key-flows](EXPERIENCE.md#key-flows)): Aarav signs up with email (`E01-REQ-01`, `E01-REQ-06`), Priya logs in with Google (`E01-REQ-01`), and returning to a saved link while logged out (`E01-REQ-02`). Each has failure paths. Flows for later epics are added by their `ux-epic` runs.

## Artifacts and handoffs

- Direction canvas (four looks on login and the workspace shell; D chosen): [PrepFlow Design Directions](https://claude.ai/artifact/MNh3qHaeWTxbaczD3duf4Q).
- Handoff: story 1.1 should add `DESIGN.md` and `EXPERIENCE.md` to its `context` and References and lose its "design system does not exist" unknown (Sofia, `bmad-agent-po`).

## Open questions

None blocking. Settled 2026-12-06: the Resend link stays in story 1.1; signup uses the Supabase default password policy (6+ characters); WCAG 2.2 AA is the floor, with no formal audit.
