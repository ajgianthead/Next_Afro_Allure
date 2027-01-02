# AfroAllure — Claude Code Instructions

## Environment Variables

### Rule: live/production keys never exist in code or `.env.local`

`.env.local` holds **development/test keys only**. Production keys live exclusively in Vercel's environment variable settings. When Vercel builds or runs the app, it injects the right value for each environment (Preview vs Production). Code never needs to know which environment it's in for the purpose of selecting a key.

**Never write conditionals like this:**
```ts
process.env.NODE_ENV === 'production'
  ? process.env.STRIPE_SECRET_LIVE_KEY
  : process.env.STRIPE_SECRET_KEY
```

**Always write this instead:**
```ts
process.env.STRIPE_SECRET_KEY
```

In Vercel: set `STRIPE_SECRET_KEY` to the test key in Preview environments and the live key in Production. One variable name, Vercel injects the right value.

### How Vercel environment injection works

In the Vercel dashboard under **Project → Settings → Environment Variables**:
- Add each variable once per environment scope (Development / Preview / Production)
- For each variable, the value differs by scope — the variable name stays the same
- `.env.local` provides values for local `next dev` only and is never committed to git

---

## Current environment variables

| Variable | Used in | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_ENV` | General | `development` locally, `production` in Vercel prod |
| `STRIPE_SECRET_KEY` | `src/lib/utils.ts` | Server-side Stripe client |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Multiple client components | Stripe.js / Connect init |
| `STRIPE_GROWTH_PRICE_ID` | `src/app/for-businesses/actions.ts`, `src/features/billing/server/trial.ts` | Growth monthly price ($35/mo). Test price in Preview, live price in Production |
| `STRIPE_GROWTH_YEARLY_PRICE_ID` | Same as above | Growth yearly price ($350/yr). Test price in Preview, live price in Production |
| `TWILIO_ACCOUNT_SID` | `src/lib/sms/twilio.ts` | Twilio account. Needed in Vercel and Trigger.dev |
| `TWILIO_AUTH_TOKEN` | `src/lib/sms/twilio.ts` | Twilio auth token. Needed in Vercel and Trigger.dev |
| `TWILIO_FROM_NUMBER` | `src/lib/sms/twilio.ts` | Shared AfroAllure toll-free number (+1...). Texts are skipped while any Twilio variable is unset |
| `SUB_WEBHOOK_SECRET` | `src/app/api/webhook/subscriptions/route.ts` | Stripe webhook verification |
| `CONNECTED_ACCOUNT_WEBHOOK_SECRET` | `src/app/api/webhook/connected_accounts/route.ts` | Stripe webhook verification |
| `NEXT_PUBLIC_SUPABASE_URL` | All Supabase clients | Dev project URL locally |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | All Supabase clients | Dev publishable key locally |
| `SUPABASE_ROLE_SECRET_KEY` | Server-side admin operations | Service role / secret key |
| `SUPABASE_CONNECTION_STRING` | `src/app/utils/dbPool.ts` | Direct Postgres pool connection (contains the DB password — never `NEXT_PUBLIC_`) |
| `RESEND_API_KEY` | Email sending (multiple files) | Resend API |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | `src/lib/abuse/useTurnstile.tsx` | Cloudflare Turnstile site key (bot check on public forms). Public by design. Unset = no widget |
| `TURNSTILE_SECRET_KEY` | `src/lib/abuse/guard.ts` | Turnstile secret; server verifies form tokens. Unset = bot check off. Test values: pass `1x0000000000000000000000000000000AA`, fail `2x0000000000000000000000000000000AA` (site key `1x00000000000000000000AA`) |
| `UPSTASH_REDIS_REST_URL` | `src/lib/abuse/guard.ts` | Upstash Redis for rate limits on public actions. Unset = no limits |
| `UPSTASH_REDIS_REST_TOKEN` | `src/lib/abuse/guard.ts` | Upstash Redis token |
| `EXPO_ACCESS_TOKEN` | `src/lib/notifications/push.ts` | Companion app alerts. Optional: only needed once "enhanced push security" is turned on at expo.dev. Then in Vercel Production and Trigger.dev |
| `TRIGGER_API_KEY` | `src/trigger/*.ts` | Trigger.dev task scheduling |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | `lib/analytics.ts`, `lib/gtag.ts` | Google Analytics |
| `ANALYTICS_API_SECRET` | `lib/analytics.ts` | GA measurement protocol secret |
| `ANALYTICS_PROPERTY_ID` | `lib/analytics.ts` | GA property ID |
| `GOOGLE_ANALYTICS_KEY` | `lib/analytics.ts` | Service account JSON (stringified) |
| `GOOGLE_MAPS_KEY` | `src/app/marketplace/actions.ts` | Google Maps geocoding |
| `NEXT_PUBLIC_GOOGLE_FONTS_API_KEY` | `src/useGoogleFonts.ts` | Google Fonts API |
| `NEXT_PUBLIC_BASE_URL` | `src/lib/siteUrl.ts` (everywhere via `SITE_URL`/`absoluteUrl`) | The one site URL: canonicals, sitemap, robots, OG, emails, pay links, auth redirects. `http://localhost:3000` locally, `https://beta.afroallure.co` in Vercel prod until the cutover to `https://afroallure.co`. No hard-coded fallback domain: set it in every Vercel environment and in Trigger.dev |
| `NEXT_PUBLIC_BOOKING_ROOT_DOMAIN` | `middleware.ts`, `src/lib/bookingUrl.ts`, `src/lib/businessHost.ts` | Root domain for business booking subdomains (`kayla.afroallure.co`). `afroallure.co` in Vercel Production, unset in Preview (falls back to `/business/<name>`), optionally `localhost:3000` locally |
| `CANONICAL_HOST_REDIRECT` | `middleware.ts` via `src/lib/canonicalHost.ts` | `on` = 301 beta.afroallure.co and www → `NEXT_PUBLIC_BASE_URL` (GET/HEAD only; never `/api/webhook/*` or `/.well-known/*`). Unset (off) everywhere until the domain cutover in `docs/domain-migration.md`; Production only after that. Does nothing while `NEXT_PUBLIC_BASE_URL` is still beta or www |
| `RUN_MIGRATIONS` | `scripts/migrate.mjs` | `on` = Vercel's production build runs new database migrations after building. Production only, after the one-time setup in `docs/deploys.md`. Unset = skipped |

### Variables that no longer exist
These were removed as part of the env cleanup (2025-04-25). Do not re-add them:
- `STRIPE_SECRET_LIVE_KEY` — replaced by `STRIPE_SECRET_KEY` (Vercel injects correct value)
- `NEXT_PUBLIC_STRIPE_LIVE_PUBLISHABLE_KEY` — replaced by `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_PROD_BASE_URL` — replaced by `NEXT_PUBLIC_BASE_URL`
- `NEXT_PUBLIC_TRIGGER_PROD_KEY` — replaced by `TRIGGER_API_KEY`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — not referenced in code, removed
- `NEXT_PUBLIC_SUPABASE_DEV_URL` — consolidated into `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_DEV_PUBLISHABLE_KEY` — consolidated into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` — prod secret, removed; use `SUPABASE_ROLE_SECRET_KEY` (Vercel injects correct value)
- `SUPABASE_DEV_SECRET_KEY` — renamed to `SUPABASE_ROLE_SECRET_KEY`
- `NEXT_PUBLIC_SUPABASE_DEV_CONNECTION_STRING` — consolidated into `NEXT_PUBLIC_SUPABASE_CONNECTION_STRING`
- `NEXT_PUBLIC_TRIGGER_API_KEY` — renamed to `TRIGGER_API_KEY` (a secret key must not carry the NEXT_PUBLIC_ prefix)
- `NEXT_PUBLIC_SUPABASE_CONNECTION_STRING` — renamed to `SUPABASE_CONNECTION_STRING` (2026-11-01): a `NEXT_PUBLIC_` variable is sent to every browser that imports it, and this one holds the database password. Code still falls back to the old name until Vercel is updated
- `NEXT_PUBLIC_ANALYTICS_API_SECRET` — renamed to `ANALYTICS_API_SECRET` (2026-11-01), same reason
- `NEXT_PUBLIC_SECRET` — no longer used by any code (2026-11-01)
- `STRIPE_SMS_PRICE_ID`, `STRIPE_SMS_YEARLY_PRICE_ID` — the SMS add-on prices, removed (2027-01-01): texts are part of Growth
- `NEXT_PUBLIC_MAILCHIMP_API_KEY` — only used by the old BullMQ reminder queue, removed (2026-10-30); reminders run on Trigger.dev

---

## Project structure notes

- Features live in `src/features/` (automatedBooking, manualBooking, availability, stripe, shared)
- Server actions are co-located under `feature/server/actions.ts`
- Domain models live under `feature/server/models/`
- Dashboard pages in `src/app/dashboard/` import from features — no business logic in page files
- Tell a business something with `notifyBusiness` (`src/lib/notifications/notify.ts`), never by inserting into `notifications`: it also alerts their phones. Pass `quiet` for things they just did themselves
- The companion app (Expo, for businesses only) is in `mobile/`: its own package.json and types, never built by Vercel. It only talks to `/api/mobile/v1` (`src/features/mobile/`); keep `mobile/src/lib/types.ts` in step with it. See `mobile/README.md`
