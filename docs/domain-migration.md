# Moving the app from beta.afroallure.co to afroallure.co

Do the steps **in this order**. Each one says where to click, how to check it
worked, and how to undo it. Nothing visitors see changes until step 6, and
nothing redirects until step 7.

The code is ready: `CANONICAL_HOST_REDIRECT` (off by default) sends
beta.afroallure.co and www.afroallure.co to afroallure.co once you turn it on.

**What stays the same:** stylist sites (kayla.afroallure.co), the
`reminder.afroallure.co` email domain, your Google Workspace email on
afroallure.co, and beta.afroallure.co itself (it keeps working and later
redirects; never delete it).

**Heads-up:** everyone will be signed out once. Sign-in cookies belong to
the exact web address (beta.afroallure.co), on purpose: stylist sites on
other subdomains can never read them. On afroallure.co people sign in again,
once.

---

## Before you start (no visible change)

1. **Deploy this branch to Production** with `CANONICAL_HOST_REDIRECT` *not
   set*. Check: https://beta.afroallure.co/pricing loads, signing in works.
2. **Check prod's business names** (Supabase → prod project
   `jappbqntqogmnoluifzx` → SQL Editor). This only reads; it should return
   no rows:

   ```sql
   select url_name from business_users
   where url_name !~ '^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])$' or url_name ~ '--'
      or url_name = any(array['m','mobile','ns1','ns2','mx','webmail','autodiscover','pricing','features','for','legal','privacy','terms','about','contact','shop','store','postmaster','abuse','webmaster','noreply','sso','oauth','connect','webhooks']);
   ```
3. **Look over published sites** (also read-only) and unpublish any test
   accounts, so they don't end up in Google:

   ```sql
   select b.business_name, b.url_name, b.created_at::date as created, w.type as site_type
   from business_users b
   left join web_editors w on w.business_id = b.business_id
   where (w.type in ('BUILDER', 'TEMPLATE') and b.published_site
          and (w.type = 'BUILDER' or w.site_data->>'templateId' is not null))
      or w.type = 'SECTIONS'
      or (w.type not in ('BUILDER', 'TEMPLATE', 'SECTIONS') and w.editor_data is not null)
   order by b.created_at;
   ```
4. **Optional, any time:** apply `supabase/migrations/20261216000000_business_slug_constraints.sql`.
   It refuses to run if step 2 found anything. Undo:
   `supabase/rollbacks/20261216000000_business_slug_constraints_down.sql`.
   Once step 2 is clean, turn on the format check for old rows too:
   `alter table public.business_users validate constraint business_users_url_name_format;`
5. **Check Resend.** Resend → **Domains**. `reminder.afroallure.co` should be
   *Verified*. Look for `beta.afroallure.co` too: I couldn't find its DNS
   records (no `resend._domainkey.beta`, no `send.beta`), so it may not be
   verified. If so, the three emails sent from `notifications@beta.afroallure.co`
   (new-signup and subscription alerts to you, and feedback) are failing
   today, before any move. Either verify that domain in Resend, or ask me to
   switch those three to `noreply@reminder.afroallure.co`. Either way, don't
   remove any DNS records for beta or reminder.

---

## 1. Add afroallure.co to Vercel

1. **Vercel** → your project → **Settings** → **Domains** → **Add** →
   `afroallure.co`. If it offers to redirect `www` to it, or it to `www`,
   choose **no redirect**: the app's redirect flag handles that (step 7).
   Leave `beta.afroallure.co`, `www.afroallure.co` and `*.afroallure.co` attached as they are.
2. Vercel shows the DNS record it wants for the apex (usually an **A** record
   `76.76.21.21`; use whatever its card shows).
3. **Cloudflare** → afroallure.co → **DNS** → **Records** → **Add record**:
   Type **A**, Name **@**, IPv4 = the value from Vercel, Proxy status
   **DNS only** (grey cloud, not orange). **Don't touch** the MX records
   (Google Workspace mail) or any TXT records.

**Check:** in a few minutes Vercel shows the domain as *Valid Configuration*
with a certificate, and https://afroallure.co loads the home page.
https://afroallure.co/.well-known/apple-developer-merchantid-domain-association
shows a file (needed for step 4).

**Undo:** delete the A record in Cloudflare and remove the domain in Vercel.

## 2. Move the Stripe webhooks to afroallure.co

Webhooks to beta keep working throughout (the redirect never touches
`/api/webhook/*`), so there's no gap.

1. **Stripe Dashboard** (live mode) → **Developers** → **Webhooks** (opens
   in Workbench).
2. For each endpoint at `https://beta.afroallure.co/...`:
   - `/api/webhook/subscriptions` (your account's events)
   - `/api/webhook/connected_accounts` (*Events on Connected accounts*)

   open it → **⋯** / **Edit destination** → change only the host to
   `https://afroallure.co`, keep the path and events → **Save**. Editing the
   URL keeps the same signing secret, so no Vercel variables change. If Stripe
   ever shows a *new* `whsec_…` secret, update `SUB_WEBHOOK_SECRET` or
   `CONNECTED_ACCOUNT_WEBHOOK_SECRET` in Vercel to match and redeploy.
3. If test-mode endpoints point at beta too, do the same there.

**Check:** on each endpoint, **Send test event** gets a 200, or the next real
event under *Event deliveries* is *Succeeded*.

**Undo:** edit the URL back to beta.afroallure.co.

## 3. Supabase sign-in addresses

**Supabase** → prod project → **Authentication** → **URL Configuration**:

1. Under **Redirect URLs**, **Add URL** `https://afroallure.co/**`. Keep the
   beta entries for now (links already sitting in inboxes use them).
2. Set **Site URL** to `https://afroallure.co` → **Save**.
3. **Authentication** → **Email Templates**: check that no template has
   `beta.afroallure.co` typed into it (`{{ .SiteURL }}` and
   `{{ .ConfirmationURL }}` are fine).

**Check:** after step 6, request a password reset for your own account; the
link in the email should open on afroallure.co and sign you in.

**Undo:** set Site URL back to `https://beta.afroallure.co`.

## 4. Apple Pay and Google Pay on afroallure.co

Bookings are charged on each stylist's own Stripe account, and Apple Pay only
shows on web addresses registered there. Payment links move to
afroallure.co in step 6, so register it on every account first. It needs
step 1 done (Stripe checks the Apple Pay file on the domain).

```powershell
vercel env pull .env.production.local --environment=production
$env:NEXT_PUBLIC_BASE_URL = 'https://afroallure.co'
node --env-file=.env.production.local scripts/register-payment-domains.mjs           # dry run: lists what it would do
node --env-file=.env.production.local scripts/register-payment-domains.mjs --apply   # registers afroallure.co everywhere
Remove-Item .env.production.local; Remove-Item Env:NEXT_PUBLIC_BASE_URL
```

(The `$env:` value wins over the file's beta value.) The first line of output
should say **LIVE**.

**Check:** run the dry run again; every business shows as *already set*.
After step 6, open a payment link in Safari on an iPhone: Apple Pay shows.

**Undo:** not needed; an extra registered domain does no harm.

## 5. Trigger.dev

**Trigger.dev** → your project → **Environment Variables** → **Production** →
`NEXT_PUBLIC_BASE_URL` = `https://afroallure.co` → **Save**. Do this at the
same time as step 6. If your tasks only read the value at deploy time,
redeploy them (`npx trigger.dev@latest deploy`).

**Check:** the next reminder or payment-link text or email links to afroallure.co.

**Undo:** set it back to `https://beta.afroallure.co`.

## 6. Switch the app's address

**Vercel** → **Settings** → **Environment Variables** → `NEXT_PUBLIC_BASE_URL`
→ **Production** only → `https://afroallure.co` → **Save** → **Deployments**
→ latest → **⋯** → **Redeploy**. The address is built into the pages, so the
redeploy is required.

**Check (on afroallure.co):**
- View the source of https://afroallure.co/pricing: the `canonical` link says afroallure.co.
- https://afroallure.co/robots.txt ends with `Sitemap: https://afroallure.co/sitemap.xml`.
- https://afroallure.co/sitemap.xml lists afroallure.co pages and stylist sites.
- Sign up a test business: the confirmation email links to afroallure.co.
- Password reset (step 3 check).
- In the dashboard: start Stripe onboarding or open the billing portal; you come back to afroallure.co.
- Book a test appointment with a deposit on a stylist site and pay it.

**Undo:** set it back to `https://beta.afroallure.co` and redeploy.

## 7. Turn on the redirects

**Vercel** → **Environment Variables** → **Add** `CANONICAL_HOST_REDIRECT` =
`on`, **Production** only → **Save** → **Redeploy**.

**Check** (PowerShell):

```powershell
curl.exe -sI https://beta.afroallure.co/pricing?x=1        # 301, Location: https://afroallure.co/pricing?x=1
curl.exe -sI https://www.afroallure.co/                    # 301, Location: https://afroallure.co/
curl.exe -s -o NUL -w "%{http_code}" -X POST https://beta.afroallure.co/api/webhook/subscriptions   # 400 (bad signature), NOT 301
curl.exe -sI https://kayla.afroallure.co/                  # no redirect (use a real stylist)
```

**Undo:** delete `CANONICAL_HOST_REDIRECT` and redeploy. Browsers that already
saw a 301 may remember it, which is why this step comes last.

## 8. Google Search Console

1. **Search Console** → property menu → **Add property** → **Domain** →
   `afroallure.co` → copy the TXT value. (There's already a
   `google-site-verification` TXT on afroallure.co; if Search Console says
   the domain is already verified, skip to 3.)
2. **Cloudflare** → **DNS** → **Add record**: Type **TXT**, Name **@**,
   Content = the value → Save → back in Search Console, **Verify**. A Domain
   property covers afroallure.co and every subdomain (stylist sites included).
3. **After step 7 only:** **Sitemaps** → submit `https://afroallure.co/sitemap.xml`.
   Don't submit the stylist subdomains' own sitemaps; the root one lists them.
4. **URL Inspection** → `https://afroallure.co/` and one stylist site →
   **Request indexing**.
5. Optional: if a URL-prefix property for `https://beta.afroallure.co` exists,
   open it → **Settings** → **Change of address** → afroallure.co.

## 9. Bing Webmaster Tools

https://www.bing.com/webmasters → **Add site** → **Import from Google Search
Console** (pick afroallure.co) → then **Sitemaps** → submit
`https://afroallure.co/sitemap.xml`.

---

## The first days after the switch

- **Stripe** → **Developers** → **Webhooks**: every endpoint *Succeeded*, no
  failures. Also check *Events on Connected accounts*.
- **Supabase** → **Authentication** → **Logs**: sign-in or reset errors
  (wrong redirect URL shows as *redirect_to not allowed*).
- **Vercel** → **Logs**: filter by status 404 and 5xx. Some 404s from old
  bookmarks are normal; repeated ones for the same path are worth a look.
- **Resend** → **Emails**: bounces or failures.
- **Search Console** → **Pages**: indexed count rising for afroallure.co;
  *Page with redirect* for beta URLs is expected.
- Support messages about being signed out: expected once per person.

## Leave in place for months

- beta.afroallure.co and www.afroallure.co in Vercel and their DNS records:
  the redirects only work while they resolve.
- The beta entries in Supabase **Redirect URLs** (remove after a few months).
- All Resend DNS records.
