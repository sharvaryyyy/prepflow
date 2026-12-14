---
id: 1
type: story
title: "Student signs up and logs in via Supabase Auth"
parent: epic-onboarding-diagnostic
covers: [E01-REQ-01, E01-REQ-02]
okrs: []
invariants: [INV-3]
context: ["_bmad-output/planning-artifacts/architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md", "_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md", "_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md"]
after: []
refined: true
hitl: true
risk: medium
---

# Student signs up and logs in via Supabase Auth

## Description

Start the PrepFlow app so a student can sign up or log in with email/password or Google, land in a protected workspace, and read only their own records. This lays the auth and data-isolation foundation every later epic builds on; the audit log and telemetry follow in story 1.5.

A person does part of this work: they create the Supabase project, put its keys in `.env.local`, turn on the Google provider, and set up custom SMTP (steps in Notes) before login can be checked end to end.

## Requirements

- **E01-REQ-01 — Email signup:** WHEN a Student submits a first name, an unused email and a password meeting the Supabase password policy, Supabase Auth shall create an unconfirmed account.
- **E01-REQ-01 — Confirmation email:** WHEN Supabase Auth creates an unconfirmed account, Supabase Auth shall send a confirmation email to that address.
- **E01-REQ-01 — Check-email screen:** WHEN Supabase Auth creates an unconfirmed account, the PrepFlow app shall show the check-email page naming that address.
- **E01-REQ-01 — Registered email:** IF a Student signs up with an already registered email, THEN the PrepFlow app shall show the same check-email page.
- **E01-REQ-01 — Missing name:** IF a Student submits signup with an empty first name, THEN the signup page shall show a field error under First name.
- **E01-REQ-01 — Weak password:** IF a Student submits a password that fails the Supabase password policy, THEN the signup page shall show the policy error under Password.
- **E01-REQ-01 — Confirmation gate:** IF a Student logs in before confirming their email, THEN the login page shall show the confirm-your-email message instead of opening the workspace.
- **E01-REQ-01 — Resend link:** WHEN an unconfirmed Student selects Resend link, Supabase Auth shall send a new confirmation email.
- **E01-REQ-01 — Resend cooldown:** WHEN a Student selects Resend link, the login page shall disable Resend link for 60 seconds.
- **E01-REQ-01 — Email confirmed:** WHEN a Student opens a valid confirmation link, the PrepFlow app shall issue a session and open the workspace page.
- **E01-REQ-01 — Expired link:** IF a Student opens an expired or already used confirmation link, THEN the login page shall show the link-expired message.
- **E01-REQ-01 — Email login:** WHEN a Student with a confirmed email submits the correct email and password, Supabase Auth shall issue a session.
- **E01-REQ-01 — Wrong credentials:** IF a Student submits an incorrect email or password, THEN the login page shall show the invalid-credentials message.
- **E01-REQ-01 — Google login:** WHEN a Student completes Google sign-in consent, Supabase Auth shall issue a session.
- **E01-REQ-01 — Google cancelled:** IF Google sign-in is cancelled or fails, THEN the login page shall show the Google-sign-in-didn't-finish message.
- **E01-REQ-01 — Account linking:** WHEN a Student signs in with Google using an already confirmed email, Supabase Auth shall link the Google identity to the existing account.
- **E01-REQ-01 — Student record:** WHEN Supabase Auth creates a new account, the PrepFlow database shall create exactly one Student record linked to that account.
- **E01-REQ-01 — Display name:** WHEN the PrepFlow database creates a Student record, it shall store the signup first name, or the Google profile first name, as the display name.
- **E01-REQ-01 — Redirect after login:** WHEN Supabase Auth issues a session, the PrepFlow app shall redirect the browser to the `next` path, else to the workspace page.
- **E01-REQ-01 — Workspace greeting:** WHEN a signed-in Student opens the workspace page, the PrepFlow app shall greet the Student by display name.
- **E01-REQ-01 — Logout:** WHEN a signed-in Student selects Sign out, the PrepFlow app shall end the session and show the login page.
- **E01-REQ-02 — Route guard:** IF an unauthenticated request accesses a protected PrepFlow route, THEN the PrepFlow request proxy shall redirect the browser to the login page.
- **E01-REQ-02 — Return path:** WHEN the PrepFlow request proxy redirects to the login page, the proxy shall carry the requested path as the `next` parameter.
- **E01-REQ-02 — Session ended:** IF a Student's session has expired, THEN the login page shall show the session-ended message.
- **E01-REQ-02 — Unverified guard:** IF an unconfirmed account requests a protected route or server action, THEN the PrepFlow app shall refuse it and show the confirm-your-email message.
- **DESIGN — Theme switch:** WHEN a Student picks Light, Dark or System in the account menu, the PrepFlow app shall apply that theme.
- **INV-3 — Row-level security:** The PrepFlow database shall enforce row-level security on every table holding Student-owned records.
- **INV-3 — Cross-student denial:** IF a signed-in Student requests another Student's Student record, THEN the PrepFlow platform shall return no data for that record.

Screens, wording, states and layout follow [EXPERIENCE.md](../planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md) (Key flows 1–3, Component patterns, State patterns) and [DESIGN.md](../planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md) (Components: auth and app-shell inventory). The quoted messages above are the EXPERIENCE.md copy.

## Invariants & Boundaries

- Binding invariants: `INV-3` (Student Data Isolation). Recording the authorization audit event is story 1.5.
- Must not change: no TargetGoal or diagnostic screens; those belong to story 1.2. The workspace page is a placeholder that 1.2 replaces.
- Must not change: no telemetry events; `student_created` and the other activation events are story 1.5, even though EXPERIENCE.md Flow 1 tags `E01-REQ-06`.
- Must not change: the sidebar shows only Today and the account menu; no other nav items, no "coming soon" (EXPERIENCE.md, Navigation rules).
- Must not change: `SUPABASE_SERVICE_ROLE_KEY` stays server-only, never a `NEXT_PUBLIC_` variable, and is used only from the admin module (Architecture Spine AD-8).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 signup | First name + new email + valid password | Account created; check-email page names the address; confirmation email sent; no workspace yet | E2E test; email seen in SMTP provider's log or test inbox |
| E01-REQ-01 registered email | Sign up with an existing email | Same check-email page; no second account | E2E negative test + DB query |
| E01-REQ-01 missing name | Empty first name | Field error under First name; no account | E2E negative test |
| E01-REQ-01 weak password | Password of 5 characters | Policy error under Password; no account | E2E negative test |
| E01-REQ-01 gate | Log in before confirming | Confirm-your-email message with Resend link; no session | E2E test |
| E01-REQ-01 resend | Select Resend link | New confirmation email; button disabled for 60 s | E2E test + test inbox |
| E01-REQ-01 confirm | Open a valid confirmation link | Session issued; workspace opens | E2E test |
| E01-REQ-01 expired link | Open a used confirmation link | Login page with link-expired message; no session | E2E negative test |
| E01-REQ-01 email login | Confirmed account, correct password | Session issued; browser lands on workspace | E2E test |
| E01-REQ-01 wrong password | Confirmed account, wrong password | Invalid-credentials message; email kept, password cleared; no session | E2E negative test |
| E01-REQ-01 Google | Google consent completed | Session issued; workspace greets the Google first name | Manual check (real Google account) |
| E01-REQ-01 Google cancelled | Cancel at Google consent | Login page with Google-didn't-finish message | Manual check |
| E01-REQ-01 linking | Confirmed email account, then Google with same email | One account, one Student record, both logins work | Manual check + DB query |
| E01-REQ-01 record + name | Any new account (email or Google) | Exactly one Student record with the display name set | DB query after signup |
| E01-REQ-01 greeting | Signed-in student opens workspace | "Welcome, {first name}." | E2E test |
| E01-REQ-01 logout | Signed-in student selects Sign out | Session ended; login page with "Signed out." toast; workspace URL redirects to login | E2E test |
| E01-REQ-02 guard | Logged-out browser opens `/workspace` | Redirected to `/login?next=/workspace`; after login lands on `/workspace` | E2E negative test |
| E01-REQ-02 session ended | Session expired, then open a protected page | Login page with session-ended message | E2E test with an expired session cookie |
| E01-REQ-02 unverified | Unconfirmed account calls a protected route | Refused; confirm-your-email message | E2E negative test |
| DESIGN theme | Pick Dark, then System, in account menu | Theme applies and persists across reload | E2E test |
| INV-3 RLS | Database catalog | Row-level security enabled on every Student-owned table | SQL query on `pg_tables.rowsecurity` |
| INV-3 denial | Student A requests Student B's Student record | No data returned | Integration test with two real sessions |

Verify: Sign up two students (one by email with a first name, one by Google), confirm each lands in the workspace greeted by name and can sign out, then show that student A asking for student B's record gets nothing.

## References

- parent — _bmad-output/planning-artifacts/epics.md, section Requirements
- design — _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md, sections Components, Colors (shadcn theme mapping), Typography
- experience — _bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md, sections Information Architecture, Voice and Tone, Component Patterns, State Patterns, Accessibility Floor, Key Flows
- architecture — _bmad-output/planning-artifacts/architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md, section Architecture decisions (AD-1, AD-2, AD-8, AD-12)
- architecture — _bmad-output/planning-artifacts/architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md, section Structural seed and operations
- decisions — _bmad-output/planning-artifacts/initiative-prepflow.md, section Notes (A10, A11, A12, A15, A16, A17)

## Notes

- Decision (2026-12-05): OAuth in v1 is Google only.
- Decision (2026-12-05): Email/password students must confirm their email before entering the workspace.
- Decision (2026-12-05): All screens, including login and signup, use shadcn/ui components installed through the shadcn MCP and follow the project design system; nothing is styled ad hoc (see the initiative Notes).
- Decision (2026-12-05, delegated): The authorization audit log and activation telemetry moved to story 1.5 to keep this story buildable in one run (initiative Notes A16).
- Decision (2026-12-05, delegated): Logout is in scope (initiative Notes A15).
- Decision (2026-12-05, delegated): One account per verified email; Google links to an existing confirmed account; unconfirmed accounts reach nothing protected (initiative Notes A11, A12).
- Decision (2026-12-05, delegated): Next.js 16 uses the `proxy.ts` convention for the session-refresh and route guard, not `middleware.ts` (Architecture Spine, Structural seed). Where EXPERIENCE.md says "Middleware", read `proxy.ts`.
- Decision (2026-12-06, UX system): Resend link stays in this story; signup uses the Supabase default password policy (6+ characters); WCAG 2.2 AA is the floor for contrast and keyboard use.
- Decision (2026-12-10, user): Email signup asks for a required first name, stored as the Student display name; Google fills it from the profile (initiative Notes A17). Closes the earlier unknown: the design system now exists and is in `context`.
- Decision (2026-12-10, user): The display name is one extra column on the existing Student table; the Architecture Spine needs no update.
- Person steps (hitl): (1) create the Supabase project; (2) put the project URL, anon key and service role key in `.env.local`; (3) create a Google Cloud OAuth client and enable the Google provider in Supabase with the app's callback URL; (4) set up a free-tier transactional email provider as Supabase custom SMTP, since the built-in mailer sends only a few emails per hour (initiative Notes A10); (5) set the Supabase site URL and keep email confirmation on.
