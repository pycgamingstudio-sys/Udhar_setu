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

The browser client uses the public publishable key. The `user_app_data` table stores one JSON document per authenticated user; Row Level Security restricts each row to its owner. Signed-in data syncs through Supabase Realtime.

## Google sign-in

1. Create a **Web application** OAuth client in Google Cloud Console.
2. Add the deployed app origin under **Authorized JavaScript origins** (and `http://localhost:5173` for local development).
3. Add this exact URI under **Authorized redirect URIs**:
   `https://bvmrklbcigotmjzbptgt.supabase.co/auth/v1/callback`
4. In Supabase Dashboard → Authentication → Providers → Google, enable Google and paste the OAuth Client ID and Client Secret.
5. In Supabase Dashboard → Authentication → URL Configuration, set Site URL to the deployed app origin and add the deployed app URL plus `http://localhost:5173/**` to Redirect URLs.

Google OAuth credentials must never be committed to this repository.

## Cashfree payments

The app creates fixed-price one-time Cashfree orders on the server. Monthly is INR 300 and yearly is INR 3,000. Renewals are manual; automatic recurring billing is not enabled.

Set these **Edge Function secrets** in Supabase Dashboard → Edge Functions → Secrets:

- `CASHFREE_CLIENT_ID`: Cashfree PG App ID / Client ID.
- `CASHFREE_CLIENT_SECRET`: Cashfree PG Secret Key.
- `CASHFREE_ENV`: `sandbox` for testing; change to `production` only after Cashfree enables live payments for the merchant.
- `APP_BASE_URL`: the deployed app's HTTPS origin, without a trailing path.

Cashfree webhook endpoint:
`https://bvmrklbcigotmjzbptgt.supabase.co/functions/v1/cashfree-webhook`

Subscribe to payment success, failure, and user-dropped events. The endpoint verifies Cashfree's HMAC signature using the raw request body and the same Cashfree Client Secret before checking the order with Cashfree and updating the subscription. Do not use a browser-supplied success redirect as proof of payment.

The create-order and verify-order functions require a signed-in Supabase user. The webhook is public by design and verifies Cashfree's signature. Supabase service keys are injected by the Edge Function runtime and must never be placed in browser code or GitHub.

## Data safety

Guest mode stores data only on the current browser/device. Sign in to use per-account cloud sync. Keep regular JSON backups from Settings.
