# Giant Strides Student Accountability and Programme Management Portal

Stage 1 (local-only): UTME Success Bootcamp 2027 registration page + admin list/export.

The briefs (`project-brief.md`, `registration-page-brief.md`) are **living documents** and can still change — check them before assuming a requirement is final.

## Local setup (no cloud accounts needed)

1. **Start Docker Desktop** (Linux containers / WSL2) and leave it running.
2. `npm install` — installs Wrangler and the Supabase CLI locally as devDependencies.
3. `npm run db:start` — starts local Supabase (Postgres, Auth, Studio, Inbucket mail inbox) and applies `supabase/migrations/0001_registrations.sql`.
   - Studio: http://127.0.0.1:54323
   - Local mail inbox: http://127.0.0.1:54324 (for login codes in later stages)
4. `.dev.vars` is gitignored and already contains local development values: local Supabase URL/keys, Cloudflare Turnstile **always-pass test keys**, a fake `ADMIN_EMAILS`, a fake `WHATSAPP_LINK`, and empty `META_PIXEL_ID`. See `.dev.vars.example` for the list of keys. For deployment later, secrets go in Cloudflare secrets, never in git.
5. Create the local admin user (public sign-up is disabled):
   ```powershell
   $env:ADMIN_PASSWORD = 'FakeLocalPassword!2027'
   npm run admin:create-local -- admin@example.test
   ```
6. `npm run dev` — starts the Worker at http://127.0.0.1:8787.

## Stage 1 pages
- `/` — public registration form (5 sections, `sessionStorage` draft, Turnstile, success screen)
- `/admin` — Supabase Auth email/password + `ADMIN_EMAILS` allowlist, search, status filter, status update, CSV export
- `/privacy` — **DRAFT** privacy notice for founder approval

## Database changes
Add numbered files in `supabase/migrations/`; apply locally with `npm run db:reset` (resets the local database — ask before doing this on any shared environment).

## Notes
- RLS is enabled on `registrations` and `audit_log` with no public policies; only the Worker's service role key reads/writes them.
- Meta Pixel is skipped while `META_PIXEL_ID` is empty.
- No deployment or cloud credentials until explicitly requested.
