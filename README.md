# Recipe site

A shared cookbook: a static site in `site/`, with Supabase for accounts, recipes, photos, notes and link import.

- Preview: `npm run dev`, then open http://localhost:4173. With `site/js/config.js` empty, changes stay in your browser.
- Tests: `npm ci && npm test` (includes the database access rules).
- Name and tagline: `site/js/config.js`.

## Connect Supabase
1. Create a project at supabase.com, then `npx supabase login`.
2. `npx supabase link --project-ref <ref>`, `npx supabase db push --remote`, `npx supabase functions deploy import-recipe --remote --use-api`.
3. Put the project URL and publishable key in `site/js/config.js`. Never put a secret or service-role key there.
4. Set the site's address under `[auth]` in `supabase/config.toml`, check it with `npx supabase config diff --remote`, then `npx supabase config push --remote`.
5. The database creates one owner invite. Read it in the SQL editor with `select token from invites where role = 'owner'`, then open `<site>/#/join/<token>`.

Anyone can read recipes. Only invited members can add, edit, or see notes and history.
Invites decide who gets in. Members sign in with Google; email sign-in is off (`[auth.email]` in `supabase/config.toml`).

## Google sign-in
1. In Google Cloud, create an OAuth client of type "Web application" with the redirect address `https://<ref>.supabase.co/auth/v1/callback`.
2. In Supabase, open Authentication > Sign In / Providers > Google, paste the client ID and secret, and switch it on. Never put the secret in this repository.
3. Keep the Email provider off, or turn email confirmation on with it. Otherwise someone could register another person's address with a password first, and share the account when that person arrives through Google.
4. Until the Google app is published (Google Auth Platform > Audience), only the test users listed there can sign in.

The site shows only the methods that are switched on, so nothing needs republishing.
