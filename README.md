# PrepFlow

Study-notebook placement preparation app built with Next.js 16 (App Router), shadcn/ui, Tailwind CSS v4, and Supabase (Auth + PostgreSQL + RLS).

## Prerequisites

- **Node.js 22+** (verified with Node 24)
- A hosted **Supabase** project (free tier)

## Local Setup

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Create `.env.local` from `.env.example` and fill in every variable:

   ```bash
   cp .env.example .env.local
   ```

   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server/test-helper only; never prefix with `NEXT_PUBLIC_`)
   - `SUPABASE_DB_URL` — Postgres connection string from **Supabase > Connect > Session pooler** (used only by integration/E2E tests)
   - `E2E_INBOX` — An inbox you own that supports `+` subaddressing (e.g. `you@gmail.com`) so E2E signups never send mail to invented addresses

3. Install Playwright Chromium (only needed for `npm run test:e2e`):

   ```bash
   npx playwright install chromium
   ```

## Hosted Supabase Person Steps

Complete these steps in your hosted Supabase dashboard before running the app or live tests:

1. **Apply the database migration:** run [20261214000001_students.sql](supabase/migrations/20261214000001_students.sql) against your hosted Supabase Postgres database (via SQL Editor or Supabase CLI after confirmation).
2. **Keep email confirmation enabled:** in **Authentication > Sign In / Providers > Email**, keep **Confirm email** turned ON.
3. **Configure custom SMTP:** in **Project Settings > Authentication > SMTP Settings**, set up a free-tier transactional email provider (the built-in Supabase mailer is capped at a few emails per hour).
4. **Paste the confirmation email template:** in **Authentication > Emails > Confirm signup**, replace the template body with [confirmation.html](supabase/templates/confirmation.html). It sends `token_hash` to `/auth/confirm` so links work on any device.
5. **Configure Site URL and Redirect URL allow-list:** in **Authentication > URL Configuration**, set **Site URL** to your app URL (`http://localhost:3000` locally, plus your deployed URL) and add `http://localhost:3000/**` and `http://127.0.0.1:3000/**` (and production `https://<your-domain>/**`) to **Redirect URLs**.
6. **Enable Google OAuth:** create a Google Cloud OAuth 2.0 Web client with Supabase's callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`), then enable **Google** in **Authentication > Sign In / Providers** with the client ID and secret.

## Running & Verifying

```bash
npm run dev              # Start Next.js dev server (http://localhost:3000)
npm run lint             # ESLint (includes AD-8 admin.ts import restriction)
npm run typecheck        # Next route typegen + TypeScript check
npm run build            # Production build
npm run test:unit        # Unit tests (no Supabase required)
npm run test:integration # Postgres RLS & auth integration tests (requires .env.local + migration)
npm test                 # All unit + integration tests
npm run test:e2e         # Playwright E2E suite (requires built app + .env.local + person steps)
```
