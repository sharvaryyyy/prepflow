---
name: PrepFlow
description: Study-notebook design system for PrepFlow, the student placement-prep web app. shadcn/ui (installed via the shadcn MCP) on Next.js 16 + Tailwind v4; this file is the brand layer and the only source of colors, type, radius and component choices.
status: final
updated: 2026-12-06
colors:
  # Raw palette (light)
  paper: '#F4F6FB'
  white: '#FFFFFF'
  ink: '#14213D'
  ink-soft: '#4E5A73'
  ink-blue: '#1B3FA0'
  rule: '#C9D2E6'
  rule-strong: '#7A86A1'
  wash: '#EEF1F8'
  grid-line: '#DFE5F2'
  highlighter: '#FFE45C'
  highlighter-soft: '#FFF1A8'
  red-pen: '#B42318'
  red-wash: '#FDECEC'
  green-pen: '#1E7F4F'
  amber-pen: '#9A5B00'
  # Raw palette (dark: the same notebook at night)
  night: '#0E1526'
  night-card: '#141D33'
  night-wash: '#1C2741'
  night-ink: '#E6EBF5'
  night-ink-soft: '#A3AEC6'
  night-blue: '#8FA8FF'
  night-rule: '#2A3656'
  night-rule-strong: '#66759C'
  night-grid-line: '#1A2440'
  night-highlighter-soft: '#2E2A12'
  night-red: '#F87171'
  night-red-wash: '#2A1416'
  night-green: '#5CC795'
  night-amber: '#F0B44C'
  # Semantic (light) — mapped 1:1 onto shadcn CSS variables
  background: '{colors.paper}'
  foreground: '{colors.ink}'
  card: '{colors.white}'
  card-foreground: '{colors.ink}'
  popover: '{colors.white}'
  popover-foreground: '{colors.ink}'
  primary: '{colors.ink-blue}'
  primary-foreground: '{colors.white}'
  secondary: '{colors.wash}'
  secondary-foreground: '{colors.ink}'
  muted: '{colors.wash}'
  muted-foreground: '{colors.ink-soft}'
  accent: '{colors.wash}'
  accent-foreground: '{colors.ink}'
  destructive: '{colors.red-pen}'
  destructive-foreground: '{colors.white}'
  destructive-surface: '{colors.red-wash}'
  border: '{colors.rule}'
  input: '{colors.rule-strong}'
  ring: '{colors.ink-blue}'
  highlight: '{colors.highlighter}'
  highlight-soft: '{colors.highlighter-soft}'
  highlight-foreground: '{colors.ink}'
  success: '{colors.green-pen}'
  warning: '{colors.amber-pen}'
  grid: '{colors.grid-line}'
  chart-1: '#1B3FA0'
  chart-2: '#E8A317'
  chart-3: '#2E8B6A'
  chart-4: '#C2410C'
  chart-5: '#6B7A99'
  # Semantic (dark)
  background-dark: '{colors.night}'
  foreground-dark: '{colors.night-ink}'
  card-dark: '{colors.night-card}'
  card-foreground-dark: '{colors.night-ink}'
  popover-dark: '{colors.night-card}'
  popover-foreground-dark: '{colors.night-ink}'
  primary-dark: '{colors.night-blue}'
  primary-foreground-dark: '{colors.night}'
  secondary-dark: '{colors.night-wash}'
  secondary-foreground-dark: '{colors.night-ink}'
  muted-dark: '{colors.night-wash}'
  muted-foreground-dark: '{colors.night-ink-soft}'
  accent-dark: '{colors.night-wash}'
  accent-foreground-dark: '{colors.night-ink}'
  destructive-dark: '{colors.night-red}'
  destructive-foreground-dark: '{colors.night}'
  destructive-surface-dark: '{colors.night-red-wash}'
  border-dark: '{colors.night-rule}'
  input-dark: '{colors.night-rule-strong}'
  ring-dark: '{colors.night-blue}'
  highlight-dark: '{colors.highlighter}'
  highlight-soft-dark: '{colors.night-highlighter-soft}'
  highlight-foreground-dark: '{colors.highlighter}'
  success-dark: '{colors.night-green}'
  warning-dark: '{colors.night-amber}'
  grid-dark: '{colors.night-grid-line}'
  chart-1-dark: '#8FA8FF'
  chart-2-dark: '#F0B44C'
  chart-3-dark: '#5CC795'
  chart-4-dark: '#FB8A5C'
  chart-5-dark: '#A3AEC6'
typography:
  display:
    fontFamily: 'Lexend'
    fontSize: 36px
    fontWeight: '600'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  h1:
    fontFamily: 'Lexend'
    fontSize: 30px
    fontWeight: '600'
    lineHeight: '1.15'
    letterSpacing: -0.02em
  h2:
    fontFamily: 'Lexend'
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  h3:
    fontFamily: 'Lexend'
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.3'
  body:
    fontFamily: 'Lexend'
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-sm:
    fontFamily: 'Lexend'
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label:
    fontFamily: 'Lexend'
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1.4'
  caption:
    fontFamily: 'Lexend'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.4'
  code:
    fontFamily: 'JetBrains Mono'
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.6'
rounded:
  # shadcn derives sm/md/lg/xl from --radius; PrepFlow sets --radius: 0.5rem.
  DEFAULT: 8px
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
  full: 9999px
spacing:
  # Tailwind 4px scale inherited. Named layout tokens only:
  sidebar: 240px
  sidebar-icon: 56px
  topbar: 60px
  content-max: 1120px
  auth-card: 400px
  page-x: 28px
  page-x-mobile: 16px
  grid-cell: 24px
components:
  button-primary:
    background: '{colors.primary}'
    foreground: '{colors.primary-foreground}'
    radius: '{rounded.md}'
    height: 40px
  button-google:
    variant: 'outline'
    background: '{colors.card}'
    foreground: '{colors.foreground}'
    border: '{colors.input}'
    radius: '{rounded.md}'
    height: 44px
  input:
    background: '{colors.card}'
    border: '{colors.input}'
    radius: '{rounded.md}'
    height: 40px
    focus-ring: '{colors.ring}'
  card:
    background: '{colors.card}'
    border: '{colors.border}'
    radius: '{rounded.lg}'
  auth-layout:
    background: '{colors.background}'
    pattern: '{colors.grid}'
    pattern-size: '{spacing.grid-cell}'
    card-width: '{spacing.auth-card}'
  sidebar:
    width: '{spacing.sidebar}'
    background: '{colors.card}'
    border: '{colors.border}'
    item-active-background: '{colors.highlight-soft}'
    item-active-foreground: '{colors.highlight-foreground}'
    item-foreground: '{colors.muted-foreground}'
  next-step-card:
    background: '{colors.highlight-soft}'
    foreground: '{colors.foreground}'
    border: '{colors.highlight}'
    radius: '{rounded.lg}'
  streak-chip:
    background: '{colors.highlight-soft}'
    foreground: '{colors.highlight-foreground}'
    icon: '{colors.primary}'
    radius: '{rounded.full}'
  alert-destructive:
    background: '{colors.destructive-surface}'
    foreground: '{colors.destructive}'
    radius: '{rounded.md}'
---

## Brand & Style

PrepFlow looks like a well-kept prep notebook: graph paper, an ink-blue pen and one highlighter. Students come to it daily for months, often tired, so the surface stays calm and very easy to read. Brightness is saved for the one thing worth doing next.

PrepFlow uses **shadcn/ui as the component contract**. Every component comes from the shadcn registry, installed through the shadcn MCP into `src/components/ui/`. This file sets the theme those components read: CSS variables, font and radius. It also names the few PrepFlow pieces that are composed from shadcn parts. Nothing is styled ad hoc: if a screen needs something this file does not cover, the design gets updated first. This file and `EXPERIENCE.md` win over any mockup.

Direction picked 2026-12-05 from the [direction canvas](https://claude.ai/artifact/MNh3qHaeWTxbaczD3duf4Q), board D, "Study notebook". Light and dark both ship.

## Colors

Three colors carry the brand. Everything else is neutral ink and paper.

- **Ink blue (`{colors.primary}` #1B3FA0 / night #8FA8FF).** Action color: primary buttons, links, focus rings, the selected tab, and the main chart series. Use it for one primary action per view. It is never a background for large areas.
- **Highlighter (`{colors.highlight}` #FFE45C, soft `{colors.highlight-soft}` #FFF1A8 / night #2E2A12).** Means "this is where you are, or what to do now". It appears in exactly three places: the active sidebar item, the streak chip, and at most one next-step card per screen. It never colors buttons, text, borders or status, and it never decorates. If two things on a screen are highlighted, one of them is wrong.
- **Paper and ink.** `{colors.background}` is the page ground, `{colors.card}` the raised sheet, `{colors.foreground}` body text, `{colors.muted-foreground}` secondary text and `{colors.border}` hairlines. `{colors.input}` is darker than `{colors.border}` so form fields meet 3:1 against their background.
- **Pens for status.** Red (`{colors.destructive}`) for errors and destructive actions, green (`{colors.success}`) for correct answers and passed checks, amber (`{colors.warning}`) for time running low and weak topics. Status always comes with an icon or a word as well as the color.
- **Charts** use `chart-1` to `chart-5` in order. `chart-1` (ink blue) is the student's own series. The other series stay quieter.

Verified contrast (WCAG 2.x):

| Pair | Light | Dark |
|---|---|---|
| foreground on background | 14.8 | 15.2 |
| foreground on card | 16.0 | 14.0 |
| muted-foreground on card | 6.9 | 7.5 |
| muted-foreground on muted | 6.1 | 6.7 |
| primary on card (links) | 9.3 | 7.4 |
| primary-foreground on primary | 9.3 | 8.0 |
| foreground on highlight-soft | 14.0 | 12.1 (highlight on night-soft: 11.3) |
| destructive on card | 6.6 | 6.1 |
| destructive on destructive-surface | 5.8 | — |
| success / warning on card | 5.0 / 5.4 | 8.0 / 9.1 |
| input border on card (non-text, needs 3:1) | 3.7 | 3.7 |

`{colors.border}` (1.5:1) is decoration only. It may never be the only thing that marks a control's edge.

### shadcn theme mapping (paste into `src/app/globals.css`)

```css
:root {
  --radius: 0.5rem;
  --background: #F4F6FB; --foreground: #14213D;
  --card: #FFFFFF; --card-foreground: #14213D;
  --popover: #FFFFFF; --popover-foreground: #14213D;
  --primary: #1B3FA0; --primary-foreground: #FFFFFF;
  --secondary: #EEF1F8; --secondary-foreground: #14213D;
  --muted: #EEF1F8; --muted-foreground: #4E5A73;
  --accent: #EEF1F8; --accent-foreground: #14213D;
  --destructive: #B42318; --destructive-foreground: #FFFFFF;
  --border: #C9D2E6; --input: #7A86A1; --ring: #1B3FA0;
  --chart-1: #1B3FA0; --chart-2: #E8A317; --chart-3: #2E8B6A; --chart-4: #C2410C; --chart-5: #6B7A99;
  --sidebar: #FFFFFF; --sidebar-foreground: #14213D;
  --sidebar-primary: #1B3FA0; --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: #FFF1A8; --sidebar-accent-foreground: #14213D;
  --sidebar-border: #C9D2E6; --sidebar-ring: #1B3FA0;
  /* PrepFlow brand-layer additions */
  --highlight: #FFE45C; --highlight-soft: #FFF1A8; --highlight-foreground: #14213D;
  --destructive-surface: #FDECEC;
  --success: #1E7F4F; --warning: #9A5B00; --grid: #DFE5F2;
}
.dark {
  --background: #0E1526; --foreground: #E6EBF5;
  --card: #141D33; --card-foreground: #E6EBF5;
  --popover: #141D33; --popover-foreground: #E6EBF5;
  --primary: #8FA8FF; --primary-foreground: #0E1526;
  --secondary: #1C2741; --secondary-foreground: #E6EBF5;
  --muted: #1C2741; --muted-foreground: #A3AEC6;
  --accent: #1C2741; --accent-foreground: #E6EBF5;
  --destructive: #F87171; --destructive-foreground: #0E1526;
  --border: #2A3656; --input: #66759C; --ring: #8FA8FF;
  --chart-1: #8FA8FF; --chart-2: #F0B44C; --chart-3: #5CC795; --chart-4: #FB8A5C; --chart-5: #A3AEC6;
  --sidebar: #141D33; --sidebar-foreground: #E6EBF5;
  --sidebar-primary: #8FA8FF; --sidebar-primary-foreground: #0E1526;
  --sidebar-accent: #2E2A12; --sidebar-accent-foreground: #FFE45C;
  --sidebar-border: #2A3656; --sidebar-ring: #8FA8FF;
  --highlight: #FFE45C; --highlight-soft: #2E2A12; --highlight-foreground: #FFE45C;
  --destructive-surface: #2A1416;
  --success: #5CC795; --warning: #F0B44C; --grid: #1A2440;
}
```

Register the additions in the Tailwind v4 `@theme inline` block (`--color-highlight`, `--color-highlight-soft`, `--color-highlight-foreground`, `--color-destructive-surface`, `--color-success`, `--color-warning`, `--color-grid`) so screens use classes like `bg-highlight-soft`. Never use a raw hex in a component or page. Theme switching uses `next-themes` with `attribute="class"`, defaulting to the system setting.

## Typography

One family, **Lexend**, loaded with `next/font/google` and set as `--font-sans`. It was designed for reading ease, which suits long study sessions. **JetBrains Mono** (`--font-mono`) is used only for code: problem statements, code blocks and the editor.

| Role | Token | Where |
|---|---|---|
| Display | `{typography.display}` | Auth page headline, results moments (mock score). At most one per screen. |
| H1 | `{typography.h1}` | Page title ("Welcome, Aarav.", "Roadmap") |
| H2 / H3 | `{typography.h2}` / `{typography.h3}` | Section and card titles |
| Body | `{typography.body}` | Default copy, form inputs (16px also stops iOS from zooming in) |
| Body-sm / Label | `{typography.body-sm}` / `{typography.label}` | Helper text, table cells, field labels |
| Caption | `{typography.caption}` | Timestamps, footnotes. Nothing smaller than 13px. |

Numbers that are compared or that tick (scores, timers, streaks, counts) use `tabular-nums`. Use sentence case everywhere, with no all-caps labels.

## Layout & Spacing

Tailwind's 4px spacing scale, inherited. Stick to the common steps (4, 8, 12, 16, 20, 24, 32, 48) and don't invent values in between.

- **Auth layout:** a centered card `{spacing.auth-card}` wide on the graph-paper ground (`{colors.background}` with 1px `{colors.grid}` lines every `{spacing.grid-cell}`). The PrepFlow mark sits above the card. The graph-paper pattern appears **only** on auth and check-email pages. Inside the app the ground is plain paper so data stays readable.
- **App shell:** the shadcn `Sidebar` is `{spacing.sidebar}` wide, with a `{spacing.topbar}` top bar. Content is capped at `{spacing.content-max}` and padded `{spacing.page-x}` (`{spacing.page-x-mobile}` on phones).
- **Focus layout:** used for the timed mock and diagnostic. There is no sidebar, a slim top bar with the timer, and content in one column with `max-w-3xl`.
- Cards in a grid use `gap-4`, page sections `gap-6` or `gap-8`.

## Elevation & Depth

It's paper, so depth comes from tone and hairlines, not shadows. Cards sit on `{colors.background}` with a `{colors.border}` line and no shadow. Popovers, dropdowns, dialogs and sheets keep shadcn's default `shadow-md`/`shadow-lg`, which only appears on floating layers. No other shadows, glows or gradients.

## Shapes

`--radius: 0.5rem` gives sm 4px, md 6px, lg 8px and xl 12px. Buttons, inputs, tabs and badges use `rounded-md` (6px). Cards, alerts and dialogs use `rounded-lg` (8px). Pills (`rounded-full`) are for the streak chip, avatars and status badges only. Corners are slightly crisp to suit a notebook, not a toy.

## Components

**The rule:** install every primitive from the shadcn registry through the shadcn MCP, then use it as installed unless an allowed edit is listed below. Choose variants through props (`variant`, `size`). The only allowed edits to installed files are the ones listed in this section.

Inventory by surface (install a component when its first story needs it):

| Surface | shadcn components |
|---|---|
| Auth (story 1.1) | `card`, `tabs`, `button`, `input`, `label`, `field`, `alert`, `separator`, `spinner`, `sonner` |
| App shell (story 1.1) | `sidebar`, `avatar`, `dropdown-menu`, `breadcrumb`, `badge`, `empty`, `skeleton`, `tooltip`, `sheet` |
| Onboarding & diagnostic (E01) | `radio-group`, `progress`, `select`, `alert-dialog` |
| Roadmap (E02) | `accordion`, `checkbox`, `badge`, `progress` |
| Practice (E03) | `tabs`, `resizable`, `scroll-area`, `textarea`, `toggle-group`, `table` |
| Mocks (E04) | `alert-dialog`, `progress`, `radio-group`, `pagination` |
| Dashboard (E05) | `chart` (Recharts), `card`, `table`, `tooltip` |
| AI help (E06) | `textarea`, `scroll-area`, `avatar`, `skeleton` |

Allowed edits and PrepFlow pieces (each built only from shadcn parts):

- **Card.** Swap `rounded-xl` for `rounded-lg` and remove `shadow-sm` in `card.tsx`.
- **Button.** Use the shadcn variants (`default` ink blue for the one primary action, `outline` for secondary and Google sign-in, `ghost` for toolbars and nav, `destructive` for destructive confirms, `link` for inline links). Allowed edit in `button.tsx`: set `default` to `h-10` (40px), `lg` to `h-11` (44px), and matching `icon` (`size-10`) and `icon-lg` (`size-11`) sizes; use `default` in forms and `lg` for auth and next-step actions.
- **Input.** Allowed edit in `input.tsx`: set height to `h-10` (40px) and keep `text-base` (16px) across all breakpoints (remove `md:text-sm`).
- **Google button.** A `Button variant="outline" size="lg"` with the official multi-color Google "G" mark, labeled "Continue with Google". This is the only multi-color icon in the app.
- **Auth layout** (`src/components/auth/auth-layout.tsx`): the graph-paper ground, the logo and a centered `Card`. Login, signup and check-email all use it.
- **App sidebar** (`src/components/shell/app-sidebar.tsx`): the shadcn `Sidebar` with `collapsible="icon"`. The active item uses `bg-sidebar-accent text-sidebar-accent-foreground` (the highlighter). Idle items use `text-muted-foreground`. Icons come from `lucide-react` at 18px.
- **Streak chip:** a `Badge` with `bg-highlight-soft text-highlight-foreground`, a lucide `Flame` icon in `text-primary`, and a tabular-nums count. It lives in the top bar.
- **Next-step card:** a `Card` with `bg-highlight-soft border-highlight`, an H3 title, one line of detail and one `Button size="lg"`. At most one per screen.
- **Empty state:** the shadcn `Empty` with a lucide icon in `text-muted-foreground`, a one-line title and a one-line body. It has one action at most, which is never highlighted.
- **Form errors:** use `Field` + `FieldError` under the input (red text with an icon, with `aria-invalid` setting the input border to `{colors.destructive}`). Form-level errors from the server (wrong credentials, unconfirmed email) use `Alert variant="destructive"` on `{colors.destructive-surface}` above the submit button.
- **Icons:** `lucide-react` only, stroke 2, sized 16, 18 or 20. No emoji anywhere in the UI.

## Do's and Don'ts

| Do | Don't |
|---|---|
| Install primitives via the shadcn MCP and use their variants | Hand-build a button, input, dialog or toast, or copy styles from elsewhere |
| Use theme classes (`bg-card`, `text-muted-foreground`, `bg-highlight-soft`) | Put raw hex, `bg-blue-700` or arbitrary `[#…]` values in components |
| Highlighter for the one "now" thing on the screen | Highlighter on buttons, text, badges or as decoration |
| One ink-blue primary action per view | Two primary buttons side by side |
| Lexend for all UI, JetBrains Mono only for code | A second display font or a serif |
| Graph-paper pattern on auth pages only | Graph paper behind data, charts or practice content |
| Hairline borders, no shadows on cards | Shadows, gradients or glows to "lift" content |
| Check both light and dark before shipping a screen | Ship a screen that has only been looked at in light mode |
