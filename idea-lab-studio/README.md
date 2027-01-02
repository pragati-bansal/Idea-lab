# Gridwork — IDEA Lab Studio

An interactive, 6-chapter Design Thinking workshop studio built with React, Vite, Tailwind CSS, Three.js, Vercel Serverless Functions, and Supabase.

Students join live workshop rooms as squads (or play solo), define problem briefs, swap challenges across teams, build prototypes in the 3D Arena or Figma, evaluate returned solutions, and defend their final pitch—with Light and Dark forest themes.

## Quick Start

```bash
npm install
npm run dev
```

- Leaving `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` blank runs the app in single-browser `localStorage` preview mode.
- To test the `/api/ai` and `/api/auth` serverless routes locally, run `vercel dev` instead of plain `npm run dev`.
- Production build: `npm run build`

## Environment Variables

Copy `.env.example` to `.env` for local development, and configure server-only variables in your **Vercel Dashboard** (never prefix secrets with `VITE_`):

### Client (`VITE_*`, safe in browser bundle)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase publishable/anon key (never `service_role`)
- `VITE_GOOGLE_CLIENT_ID` — Optional Google OAuth Web Client ID

### Server-Only (Vercel Functions: `api/ai.js`, `api/auth.js`)
- `GEMINI_API_KEY` — Google Gemini API key
- `GEMINI_MODEL` — Model ID (default: `gemini-2.0-flash`)
- `ALLOWED_ORIGINS` — Optional comma-separated trusted CORS origins
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — Optional distributed Redis rate limiter (falls back to in-memory sliding window when omitted)
- `REQUIRE_AI_AUTH` — Set `'true'` to require an active squad session or teacher JWT on `/api/ai`

## Database Setup (Supabase)

1. Open **Supabase Dashboard → SQL Editor** and run `supabase_schema.sql` (safe to re-run on fresh or existing projects).
2. If upgrading an older schema that already ran `supabase_schema.sql` before the security hardening update, run `supabase_security_migration.sql`.

## Adding Game Master (Teacher) Users

Public signup is disabled in the Game Master console (`#/teacher` and `api/auth.js`). To provision one or more Game Masters:

1. In **Supabase Dashboard → Authentication → Users**, create each user via **Add user** (with **Auto Confirm User** checked) or **Invite user**.
   *(Recommended: disable **Allow new users to sign up** in Supabase Authentication provider settings.)*
2. In **Supabase Dashboard → SQL Editor**, promote their `public.profiles` role to `'teacher'`:

```sql
update public.profiles
set role = 'teacher'
where lower(email) in (
  'gm1@college.edu',
  'gm2@college.edu'
);
```

3. Game Masters can now sign in at `#/teacher` or use **Forgot password?** to reset their password.

## Security Architecture

- **Auth & Cookies (`api/auth.js`, `src/services/supabaseAuth.js`)**: Proxies sign-in, password reset, refresh, and sign-out with IP + email rate limiting (`429` + `Retry-After`). Refresh tokens are stored exclusively in `HttpOnly; SameSite=Lax` (`Secure` on HTTPS) cookies; short-lived access tokens stay in memory only.
- **AI Proxy (`api/ai.js`, `api/_security.js`)**: Enforces strict payload schemas, prototype-pollution checks, explicit CORS allowlists, security headers, and IP + user/session rate limiting.
- **Database (`supabase_schema.sql`)**: Enforces `FORCE ROW LEVEL SECURITY`, a trigger preventing direct REST tampering with `swap_phase` / `swap_map` / `created_by`, DB-backed RPC rate limiting (`rpc_rate_limits`), safe JSONB integer parsing, and anti-impersonation checks on student workspace updates.
