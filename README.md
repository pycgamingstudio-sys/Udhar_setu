# Udhar Setu

A Hindi-first, mobile-friendly udhar ledger built with React, TypeScript, Vite and Supabase.

## Local development

```bash
npm ci
npm run dev
```

## Verification

```bash
npm run typecheck
npm run lint
npm run build
```

## Supabase

The app uses the Udhar Setu Supabase project. The browser client uses the public publishable key; it is not a secret. The `user_app_data` table stores one JSON document per authenticated user. Row Level Security restricts every row to its owner. The app keeps a device-local cache and syncs signed-in data to Supabase.

Optional deployment variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The project URL and publishable key have safe public defaults in `src/lib/supabase.ts`.

## Google sign-in setup required

The code uses Supabase Google OAuth. Before enabling it for users:
1. Configure a Google OAuth Web client in Google Cloud.
2. In Supabase Dashboard → Authentication → Providers → Google, enable Google and enter the OAuth client ID and client secret.
3. Set the Supabase Site URL to the deployed app URL.
4. Add the deployed app URL and local development URL to the Supabase redirect URL allow list.
5. Confirm the OAuth consent screen is configured for the intended audience.

Google OAuth credentials are intentionally not committed to this repository.

## Data safety

Guest mode stores data only on the current browser/device. Sign in to use per-account cloud sync. Keep regular JSON backups from Settings. Do not put a Supabase service-role key in this frontend.
