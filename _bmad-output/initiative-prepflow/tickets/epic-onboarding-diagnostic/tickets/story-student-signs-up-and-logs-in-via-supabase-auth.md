---
id: 1
type: story
title: "Student signs up and logs in via Supabase Auth"
parent: epic-onboarding-diagnostic
covers: [E01-REQ-01, E01-REQ-02]
okrs: []
invariants: [INV-3]
context: ["_bmad-output/arch-spine-prepflow/arch-spine-prepflow.md"]
after: []
refined: false
hitl: true
risk: medium
---

# Student signs up and logs in via Supabase Auth

## Description

Start the PrepFlow app so a student can sign up or log in with email/password or Google, land in a protected workspace, and read only their own records. This lays the auth and data-isolation foundation every later epic builds on; the audit log and telemetry follow in story 1.5.

A person does part of this work: they create the Supabase project, put its keys in `.env.local`, turn on the Google provider, and set up custom SMTP (steps in Notes) before login can be checked end to end.

## Requirements

- **E01-REQ-01 — Email signup:** WHEN a Student submits an unused email and a password meeting the Supabase project's password policy, Supabase Auth shall create an unconfirmed account.
- **E01-REQ-01 — Confirmation email:** WHEN Supabase Auth creates an unconfirmed account, Supabase Auth shall send a confirmation email to that address.
- **E01-REQ-01 — Weak password:** IF a Student submits a password that fails the Supabase project's password policy, THEN the signup page shall show the policy error.
- **E01-REQ-01 — Confirmation gate:** IF a Student logs in before confirming their email, THEN the login page shall show a confirm-your-email message instead of opening the workspace.
- **E01-REQ-01 — Email login:** WHEN a Student with a confirmed email submits correct email and password, Supabase Auth shall issue a session.
- **E01-REQ-01 — Google login:** WHEN a Student completes Google sign-in consent, Supabase Auth shall issue a session.
- **E01-REQ-01 — Account linking:** WHEN a Student signs in with Google using an already confirmed email, Supabase Auth shall link the Google identity to the existing account.
- **E01-REQ-01 — Workspace redirect:** WHEN Supabase Auth issues a session, the PrepFlow app shall redirect the browser to the workspace page.
- **E01-REQ-01 — Wrong credentials:** IF a Student submits an incorrect email or password, THEN the login page shall show an invalid-credentials error.
- **E01-REQ-01 — Student record:** WHEN Supabase Auth creates a new account, the PrepFlow database shall create exactly one Student record linked to that account.
- **E01-REQ-01 — Logout:** WHEN a signed-in Student selects sign out, the PrepFlow app shall end the session and show the login page.
- **E01-REQ-02 — Route guard:** IF an unauthenticated request accesses a protected PrepFlow route, THEN the PrepFlow request proxy shall redirect the browser to the login page.
- **E01-REQ-02 — Unverified guard:** IF an unconfirmed account requests a protected route or server action, THEN the PrepFlow app shall refuse it and show the confirm-your-email message.
- **INV-3 — Row-level security:** The PrepFlow database shall enforce row-level security on every table holding Student-owned records.
- **INV-3 — Cross-student denial:** IF a signed-in Student requests another Student's Student record, THEN the PrepFlow platform shall return no data for that record.

## Invariants & Boundaries

- Binding invariants: `INV-3` (Student Data Isolation). Recording the authorization audit event is story 1.5.
- Must not change: no TargetGoal or diagnostic screens; those belong to story 1.2. The workspace page is a placeholder that 1.2 replaces.
- Must not change: `SUPABASE_SERVICE_ROLE_KEY` stays server-only, never a `NEXT_PUBLIC_` variable, and is used only from the admin module (Architecture Spine AD-8).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 signup | New email + valid password | Account created; confirmation email sent; no workspace yet | E2E test; email seen in the SMTP provider's log or test inbox |
| E01-REQ-01 weak password | New email + password failing policy | Policy error on signup page; no account | E2E negative test |
| E01-REQ-01 gate | Log in before confirming | Confirm-your-email message; no session | E2E test |
| E01-REQ-01 email login | Confirmed account, correct password | Session issued; browser lands on workspace | E2E test |
| E01-REQ-01 Google | Google consent completed | Session issued; browser lands on workspace | Manual check (real Google account) |
| E01-REQ-01 linking | Confirmed email account, then Google with same email | One account, one Student record, both logins work | Manual check + DB query |
| E01-REQ-01 wrong password | Confirmed account, wrong password | Invalid-credentials error; no session | E2E negative test |
| E01-REQ-01 record | Any new account (email or Google) | Exactly one Student record for that account | DB query after signup |
| E01-REQ-01 logout | Signed-in student selects sign out | Session ended; login page shown; workspace URL redirects to login | E2E test |
| E01-REQ-02 | Logged-out browser opens workspace URL | Redirected to login page | E2E negative test |
| E01-REQ-02 unverified | Unconfirmed account calls a protected route | Refused; confirm-your-email message | E2E negative test |
| INV-3 RLS | Database catalog | Row-level security enabled on every Student-owned table | SQL query on `pg_tables.rowsecurity` |
| INV-3 denial | Student A requests Student B's Student record | No data returned | Integration test with two real sessions |

Verify: Sign up two students (one by email, one by Google), confirm each lands in the workspace and can sign out, then show that student A asking for student B's record gets nothing.

## References

- parent — _bmad-output/initiative-prepflow/tickets/epic-onboarding-diagnostic/epic-onboarding-diagnostic.md, section Requirements
- architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Architecture decisions (AD-1, AD-2, AD-8, AD-12)
- architecture — _bmad-output/arch-spine-prepflow/arch-spine-prepflow.md, section Structural seed and operations
- decisions — _bmad-output/initiative-prepflow/initiative-prepflow.md, section Notes (A10, A11, A12, A15, A16)

## Notes

- Decision (2026-12-05): OAuth in v1 is Google only.
- Decision (2026-12-05): Email/password students must confirm their email before entering the workspace.
- Decision (2026-12-05): All screens, including login and signup, use shadcn/ui components installed through the shadcn MCP and follow the project design system; nothing is styled ad hoc (see the initiative Notes).
- Decision (2026-12-05, delegated): The authorization audit log and activation telemetry moved to story 1.5 to keep this story buildable in one run (initiative Notes A16).
- Decision (2026-12-05, delegated): Logout is in scope (initiative Notes A15).
- Decision (2026-12-05, delegated): One account per verified email; Google links to an existing confirmed account; unconfirmed accounts reach nothing protected (initiative Notes A11, A12).
- Decision (2026-12-05, delegated): Next.js 16 uses the `proxy.ts` convention for the session-refresh and route guard, not `middleware.ts` (Architecture Spine, Structural seed).
- Unknown: The project design system (DESIGN.md) from the UX designer does not exist yet. This story stays unrefined until it does; then it is added to `context` and References.
- Person steps (hitl): (1) create the Supabase project; (2) put the project URL, anon key and service role key in `.env.local`; (3) create a Google Cloud OAuth client and enable the Google provider in Supabase with the app's callback URL; (4) set up a free-tier transactional email provider as Supabase custom SMTP, since the built-in mailer sends only a few emails per hour (initiative Notes A10); (5) set the Supabase site URL and keep email confirmation on.
