---
name: PrepFlow
status: final
updated: 2026-12-06
sources:
  - ../../initiative-prepflow.md
  - ../../../implementation-artifacts/1-1-student-signs-up-and-logs-in-via-supabase-auth.md
  - ../../prds/prd-prepflow-2026-12-05/prd.md
  - ../../architecture/architecture-prepflow-2026-12-05/ARCHITECTURE-SPINE.md
---

# PrepFlow — Experience Spine

## Foundation

PrepFlow is a responsive web app (Next.js 16 App Router, shadcn/ui via the shadcn MCP, Supabase). It is designed laptop-first and fully usable on a phone. There is no native app. Students are pre-final and final-year students (PRD personas: Aarav, six months out; Priya, four weeks out). They use it in short daily sessions, often at night, so light and dark mode both ship.

[DESIGN.md](DESIGN.md) owns the visual layer: tokens, the shadcn theme and the component inventory. This file owns behavior: surfaces, states, wording, interaction and flows. Every UI story cites both files by section, e.g. `EXPERIENCE.md#state-patterns`. If a mockup disagrees with either file, the files win.

## Information Architecture

| Surface | Route | Layout | Reached from | Ships in |
|---|---|---|---|---|
| Log in | `/login` | Auth | Logged-out visit, sign-out, route guard | Story 1.1 |
| Sign up | `/signup` | Auth | "Create an account" on log in | Story 1.1 |
| Check your email | `/check-email` | Auth | After email signup | Story 1.1 |
| Auth callbacks | `/auth/confirm`, `/auth/callback` | None (redirect only) | Email link, Google consent | Story 1.1 |
| Today (workspace) | `/workspace` | App shell | After any login; sidebar | Story 1.1 (placeholder), replaced by 1.2 |
| Diagnostic | `/diagnostic` | Focus | Next-step card on Today | E01 |
| Roadmap | `/roadmap` | App shell | Sidebar | E02 |
| Practice | `/practice`, `/practice/[id]` | App shell / split | Sidebar, roadmap topic | E03 |
| Mocks | `/mocks`, `/mocks/[id]` | App shell / Focus | Sidebar, weak-topic prompts | E04 |
| Progress | `/progress` | App shell | Sidebar, streak chip | E05 |
| Ask PrepFlow | `/ask` | App shell | Sidebar | E06 |
| Account | dropdown on avatar | Menu | Sidebar footer | Story 1.1 (theme + sign out) |

**Navigation rules**

- The sidebar shows only surfaces that have shipped. In story 1.1 that's **Today** alone, plus the account menu. Each epic adds its own item, in the order shown above. Don't show "coming soon" items.
- Account menu (sidebar footer avatar → `DropdownMenu`): name and email, **Theme** (Light / Dark / System), **Sign out**.
- The top bar has a breadcrumb on the left and the streak chip on the right. The streak chip arrives with E05; until then the top bar shows only the breadcrumb.
- **Focus layout** (diagnostic, active mock) hides the sidebar. The way out is an explicit "Exit" that asks for confirmation if progress would be lost.
- Only one modal layer: never open a dialog on top of a dialog or sheet.
- `/` redirects to `/workspace` when logged in and to `/login` otherwise.

**Breakpoints**

| Width | Shell |
|---|---|
| ≥ 1024px | Sidebar expanded (240px) |
| 768–1023px | Sidebar collapsed to an icon rail, with tooltips on the icons |
| < 768px | Sidebar becomes a `Sheet`, opened by a menu button in the top bar. Cards stack in one column. The auth card goes full width with a 16px gutter. |

## Voice and Tone

PrepFlow talks like a calm senior who has already been through placements: plain, specific and kind, never hyped. Brand visuals live in DESIGN.md; this covers UI microcopy.

| Do | Don't |
|---|---|
| "Log in to PrepFlow" | "Welcome back, champ! 🚀" |
| "That email and password don't match. Check them and try again." | "Error 400: invalid_grant" |
| "Confirm your email first. We sent a link to `{email}`." | "Your account is not verified!!" |
| "Start diagnostic" | "Click here to begin your journey" |
| "No attempts yet. Your score starts with your first practice." | "Nothing to see here 🙁" |
| "Saved." | "Your attempt has been successfully saved to the database." |

Rules:
- Name buttons with verb + object ("Create account", "Start diagnostic"). Avoid "Submit" or "OK".
- Say what happened and what to do next in two short sentences at most. Never blame the student, and never show raw error codes (log them instead).
- Use sentence case, no exclamation marks, no emoji.
- Address the student as "you". Use their first name only in the Today greeting.

## Component Patterns

Visual specs are in [DESIGN.md#components](DESIGN.md#components). These are behavior rules.

| Pattern | Behavior |
|---|---|
| Auth card | `Tabs` switch between Log in and Sign up. Each tab is its own route (`/login`, `/signup`), so links and the back button work. Google sits on top, then "or with email", then the email form. The email field is kept when switching tabs. |
| Forms | Validate on submit, then re-validate each field as the student types. Field errors go under the field (`FieldError`) and focus moves to the first invalid field. Server errors go in one `Alert` above the submit button. While a request is pending, the submit button is disabled and shows a `Spinner` plus a verb ("Logging in…"). Pressing Enter submits. Don't disable the button before the first submit. |
| Password field | Has a show/hide toggle (an icon button labeled "Show password"). On signup, helper text shows the policy before typing. PrepFlow uses the Supabase default policy (minimum 6 characters, no required character types), so the copy is "At least 6 characters." If the Supabase setting changes, this copy changes with it. If Supabase rejects the password, show its message in `FieldError`. |
| Google sign-in | One click goes straight to Google consent. On return, `/auth/callback` exchanges the session and redirects. If the student cancels or it fails, they land back on `/login` with the Alert "Google sign-in didn't finish. Try again or use email." |
| Primary action | One `default` button per view. A second action uses `outline` or `ghost`. |
| Next-step card | At most one per screen, always the single most useful next action (diagnostic, then today's practice, then weak-topic recovery). It disappears when there is nothing to do; don't fill it with a generic suggestion. |
| Toasts (`sonner`) | Bottom-right (bottom-center on phones), 4 seconds, for confirmations that need no action ("Saved.", "Signed out."). An error the student must act on is never a toast. It goes inline. |
| Destructive or lossy actions | `AlertDialog` naming the consequence ("Leave the mock? Your answers so far are submitted and the timer stops."). Cancel is focused by default. |
| Sign out | Ends the session immediately, with no confirmation. Redirects to `/login` with the toast "Signed out." |

## State Patterns

| State | Treatment |
|---|---|
| Page loading | `Skeleton` blocks that match the final layout. Don't use a full-page spinner. If loading takes over 10s, show an inline Alert with "Retry". |
| Action pending | A `Spinner` in the button and the button disabled. Everything else stays usable. |
| Empty | The shadcn `Empty`: icon, one-line title, one-line body saying what fills it, and at most one action. Copy examples: Roadmap "Appears after your diagnostic.", Readiness "No attempts yet. Your score starts with your first practice." |
| Inline error (recoverable) | `Alert variant="destructive"` in place of the failed content, with "Try again". The rest of the page keeps working. |
| Form error | See Forms in Component Patterns. The input keeps its value except for passwords after a failed login. |
| Saving student work (`INV-1`) | Show "Saved." or a completion screen only after the server confirms the write. While pending: "Saving…". On failure, keep the answer on screen and show "Couldn't save. Check your connection and try again." Never show a success that didn't happen. |
| Offline | A toast once: "You're offline. We'll retry when you're back." Submit buttons that need the server show the offline message inline when pressed. |
| Not found / not yours (`INV-3`) | Records owned by another student look exactly like "not found": a shared `not-found` page with "We couldn't find that page." and a link to Today. Never say "access denied", because that reveals the record exists. |
| Session expired | Redirect to `/login?next={path}` with the Alert "Your session ended. Log in again to continue." After login, return to `{path}`. |
| Unauthenticated hit on a protected route (`E01-REQ-02`) | Middleware redirects to `/login?next={path}` with no message. This is the normal path. |

## Interaction Primitives

- **Keyboard:** every action can be reached with Tab. Enter submits forms. Esc closes the topmost menu, sheet or dialog. `Ctrl/⌘+B` toggles the sidebar (shadcn default). Don't add other global shortcuts until a practice or mock story asks for them.
- **Focus:** visible ring on every control (`ring` token). When a route changes, focus moves to the page `h1`. On form error, focus moves to the first invalid field.
- **Motion:** shadcn's default enter and exit only, plus `Skeleton` pulse. Everything respects `prefers-reduced-motion`. No confetti or celebration animations.
- **Banned everywhere:** stacked modals, hover-only controls, infinite scroll (paginate), toasts for errors that need action, placeholder text used as a label, disabled buttons with no explanation nearby, any color outside DESIGN.md.

## Accessibility Floor

Target: **WCAG 2.2 AA for contrast and keyboard use** (confirmed by the user, 2026-12-06; no formal audit).

- Every color pair in [DESIGN.md#colors](DESIGN.md#colors) has been checked in both modes. Text ≥ 4.5:1; control edges and focus rings ≥ 3:1.
- Every input has a visible `Label` (via `Field`), and errors are linked with `aria-describedby` (shadcn `Field` does this). Form-level errors use `role="alert"`.
- Icon-only buttons have an `aria-label` ("Sign out", "Show password", "Open menu").
- Status is never shown by color alone. It always has an icon and/or a word.
- Touch targets are ≥ 40px (auth and next-step actions 44px). Inputs are 16px text.
- The page `<title>` follows "`{Surface}` · PrepFlow".

## Key Flows

### Flow 1 — Aarav signs up with email (`E01-REQ-01`, `E01-REQ-06`)

Aarav, a pre-final-year CS student, opens PrepFlow on his laptop one evening.

1. He visits `/` while logged out and is redirected to `/login`. He picks the **Sign up** tab (`/signup`).
2. He enters his email and a password. The helper text shows the policy before he types.
3. He presses **Create account**. The button shows "Creating account…".
4. He's taken to `/check-email`: "Check your inbox. We sent a confirmation link to aarav.k@college.edu. Open it on this device to continue." There's a secondary link back to log in.
5. He opens the link. `/auth/confirm` verifies it and redirects him to `/workspace`.
6. **Climax:** Today greets him with "Welcome, Aarav." The sidebar shows one highlighted item, Today, and the page shows one clear next step. In story 1.1 that's the placeholder line "Your workspace is ready. Your starting point comes next."; story 1.2 swaps it for the diagnostic next-step card.

Failure paths:
- Weak password: `FieldError` under Password with the policy message. No account is created.
- Email already registered: show the same `/check-email` screen, so the app never reveals which emails have accounts. This matches Supabase's behavior when email confirmation is on.
- He tries to log in before confirming: the Alert reads "Confirm your email first. We sent a link to `{email}`." Below it is a ghost button, **Resend link**. Pressing it resends the confirmation email, then shows the toast "Sent. Check your inbox." The button stays disabled for 60 seconds.
- Expired or used confirmation link: `/login` with the Alert "That link has expired. Log in to get a new one."

### Flow 2 — Priya logs in with Google (`E01-REQ-01`)

Priya, a final-year student four weeks from interviews, is on her phone between classes.

1. On `/login` (full-width card on mobile) she taps **Continue with Google**.
2. She completes Google consent and returns through `/auth/callback`.
3. **Climax:** she lands on `/workspace` in under two taps, with no form to fill. On her first ever login, exactly one Student record is created behind the scenes.

Failure: she cancels consent and lands back on `/login` with "Google sign-in didn't finish. Try again or use email."

### Flow 3 — Returning to a saved link while logged out (`E01-REQ-02`)

1. Aarav's session has ended. He opens a bookmarked `/workspace`.
2. Middleware redirects him to `/login?next=/workspace`.
3. He logs in with email. If he types the wrong password, he sees "That email and password don't match. Check them and try again." His email stays in the field and the password clears.
4. **Climax:** after a successful login he goes to `/workspace`, the page he asked for, not a generic home.
