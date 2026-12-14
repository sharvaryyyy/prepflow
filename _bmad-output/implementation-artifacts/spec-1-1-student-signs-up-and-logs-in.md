---
title: 'Story 1.1: Student signs up and logs in via Supabase Auth'
type: 'feature'
created: '2026-12-14'
status: 'in-progress'
baseline_commit: '668eb6a61a6ad284a5e1f4a53c034f45c58ae4d2'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/1-1-student-signs-up-and-logs-in-via-supabase-auth.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/DESIGN.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-prepflow-2026-12-05/EXPERIENCE.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** PrepFlow has no application yet. Students cannot create an account or log in, and later epics have no auth, data isolation or app shell to build on.

**Approach:** Scaffold the Next.js app and build email and Google auth on Supabase, a protected placeholder workspace, and a `students` table isolated by row-level security. The story file in `context` is binding: every requirement and every row of its Verification table. This spec adds only what the story leaves open.

## Boundaries & Constraints

**Always:**
- Take copy from EXPERIENCE.md and tokens from DESIGN.md. Build UI only from shadcn components and theme classes, in light and dark.
- `proxy.ts` refreshes the session and redirects. It is not the authorization boundary: protected pages and server actions re-check the user and email confirmation against the Auth server.
- Accept `next` only as a same-origin relative path; otherwise use `/workspace`.
- Never reveal whether an email is registered. Never show raw error codes.
- Decision (user, 2026-12-14): edit installed sizes in `button.tsx` (`default` 40px, `lg` 44px, matching icon sizes) and `input.tsx` (40px, 16px text), and list both in DESIGN.md as allowed edits.
- Decision (user, 2026-12-14): test against the hosted Supabase project; no local Supabase.
- Ask the user before applying the migration to the hosted project. Tests create only tagged test accounts and delete only those.
- Decision (user, 2026-12-14): keep this as one spec.

**Never:**
- Goal or diagnostic screens, audit log, telemetry, account deletion, nav items other than Today.
- Service-role key in app code paths of this story, or in any `NEXT_PUBLIC_` variable. Test helpers may use it.
- Other changes to the hosted project (dashboard settings are person steps), deploys, or pushes.

## I/O & Edge-Case Matrix

Cases beyond the story's Verification table:

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Hostile return path | `next=https://evil.com`, `//evil.com`, `/\evil.com` | Lands on `/workspace` | Ignored silently |
| Missing Student row | Confirmed user, no `students` row | Row is created; workspace opens | Greeting "Welcome." if no name is known |
| Google gives no given name | Only a full name | First word of the full name is stored | Empty name allowed |
| Plain vs ended session | No auth cookie / cookie that no longer works | No message / session-ended message | `next` kept in both |
| Email rate limit | Supabase refuses to send another email | "Too many tries. Wait a minute and try again." inline | No success toast |
| Auth unreachable | Network or 5xx failure | "Something went wrong on our side. Try again." inline | Form values kept, except password |
| Logged-in visit | Open `/login` or `/signup` with a session | Redirect to `/workspace` | N/A |

</frozen-after-approval>

## Code Map

No application code exists; the repo holds only planning docs and BMad. Do not touch `_bmad/`, `.claude/skills/` or planning docs, except the approved DESIGN.md edit.

- `ARCHITECTURE-SPINE.md` (AD-1, 2, 8, 12, 14; Structural seed) -- folder layout, pinned versions, result envelope.
- `DESIGN.md#colors` -- theme CSS to paste into `globals.css`.
- shadcn style `new-york` (registry `new-york-v4`) -- matches DESIGN.md's Card edit. Registry files import `cn` from the `cn` npm package, which shadcn publishes.
- `@supabase/ssr` 0.12.7 -- `setAll(cookies, headers)`: apply the headers too, so authenticated responses are not cached.
- `node_modules/next/dist/docs/` -- Next 16.5 docs matching the installed version.

## Tasks & Acceptance

**Execution:**
- [ ] `package.json`, configs, `.gitignore`, `.env.example` -- scaffold Next 16.5.0 at the repo root with npm, exact versions -- scaffold elsewhere and copy in, since the root is not empty.
- [ ] `.mcp.json`, `components.json`, `src/components/ui/*` -- configure the shadcn MCP and install the auth and shell inventory through it; apply the approved Card, Button and Input edits.
- [ ] `DESIGN.md` -- list the Button and Input size edits as allowed and correct the "as installed" wording.
- [ ] `src/app/globals.css`, `src/app/layout.tsx` -- theme, fonts, `next-themes`, toaster.
- [ ] `supabase/templates/confirmation.html` -- template the person pastes into the dashboard; the link carries `token_hash` to `/auth/confirm`, so it works on any device.
- [ ] `supabase/migrations/*_students.sql` -- `students` (id references `auth.users` with cascade, `display_name`, `status`, timestamps), RLS with own-row SELECT only, signup trigger, `ensure_student()` SECURITY DEFINER function keyed on `auth.uid()`.
- [ ] `src/lib/supabase/{client,server,proxy,admin}.ts`, `src/proxy.ts`, `eslint.config.mjs` -- session helpers, route guard, restricted-import rule for `admin.ts`.
- [ ] `src/modules/onboarding/*` -- validation, safe `next`, auth error mapping, `requireStudent()`, auth server actions.
- [ ] `src/app/(auth)/*`, `src/app/auth/{confirm,callback}/route.ts`, `src/components/auth/*` -- login, signup and check-email screens and callbacks.
- [ ] `src/app/(app)/*`, `src/app/page.tsx`, `src/app/not-found.tsx`, `src/components/shell/*` -- shell, account menu, placeholder workspace, root redirect.
- [ ] `tests/unit/*`, `tests/integration/*`, `tests/e2e/*` -- cover the matrix above and every automatable row of the story's table. Confirmation links come from the admin `generateLink` API; UI signups use plus-addresses of an inbox set in `E2E_INBOX`, so no mail goes to invented addresses. The RLS catalog check and the unverified-guard test connect with a test-only `SUPABASE_DB_URL`.
- [ ] `README.md` -- setup and person steps, including two the story omits: the hosted confirmation email template and the redirect URL allow-list.

**Acceptance Criteria:**
- Given a fresh checkout, the README and a configured Supabase project, when a developer follows the steps, then the app runs and the test commands pass.
- Given any screen at 375, 800 and 1280px in light and dark, when it is viewed, then it follows the EXPERIENCE.md breakpoints and every control works by keyboard with visible focus.
- Given a file outside the approved list imports `admin.ts`, when lint runs, then it fails.

## Implementation Notes

### Handover, 2026-12-14

The implementation run stopped early. Only the scaffold exists; no screens, auth code, migration or tests are written, and the app does not build yet.

- **Present:** `package.json` and lockfile with exact versions, `tsconfig.json`, a base `eslint.config.mjs`, `.env.example`, `.gitignore`, `.mcp.json` (shadcn MCP), `components.json`, and `src/app/globals.css` with the DESIGN.md theme.
- **Not started:** everything else under Tasks. In the partly done tasks, still missing are the shadcn components with the Card, Button and Input edits, `layout.tsx`, the `admin.ts` import rule, and the Next, PostCSS/Turbopack, Vitest and Playwright configs. The test scripts in `package.json` have no config behind them.
- **Checked:** `npm run lint` passes. Type checking fails because there are no TypeScript files yet. Build and tests were not run.
- **Hosted Supabase:** nothing has been applied. `.env.local` is not in the repo; create it from `.env.example`. The person steps in the story are not confirmed as done. Ask the project owner before applying the migration.
- **To resume:** run `npm ci`, then `bmad-build` with this spec file. Its status is `in-progress`, so it continues at implementation and keeps `baseline_commit`.

## Spec Change Log

## Review Triage Log

## Design Notes

- With confirmation on, Supabase gives unconfirmed accounts no session, so the normal path is the login error. The unverified guard is a second layer; test it by clearing `email_confirmed_at` on a live session.
- `@google/genai` is not installed here, although the Spine's stack table mentions story 1.1. Nothing uses it before Epic 6.

## Verification

**Prerequisite:** the story's person steps are done, `.env.local` is filled and the migration is applied. Without these, only lint, typecheck, build and unit tests can run; report the rest as not run.

**Commands:**
- `npm run lint && npm run typecheck && npm run build` -- expected: no errors
- `npm test` -- expected: unit and integration tests pass, including cross-student denial and the RLS catalog check
- `npm run test:e2e` -- expected: all story scenarios pass except Google

**Manual checks (if no CLI):**
- Google login, cancel and account linking, with a real Google account.
- The confirmation email arrives in the `E2E_INBOX` inbox and its link opens the workspace.
