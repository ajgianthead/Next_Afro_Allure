-- Accounts the admin sets up for a stylist expire if the owner never claims
-- them (sets a password). The admin picks 7, 14 or 30 days and can extend.
-- Owners get reminders 3 days and 1 day before. At expiry the account is
-- hidden: site offline, sign-in blocked, web address freed. It can be revived
-- for 30 days, then it is deleted. Claimed accounts are never touched.
-- The daily Trigger.dev task "claim-expiry" (src/trigger/claimExpiry.ts) runs it.

alter table public.business_users
    -- Null: never expires (signed up themselves, claimed, or set up before this).
    add column if not exists claim_expires_at timestamptz,
    -- Reminders sent for the current expiry date: 0 none, 1 three-day, 2 one-day.
    add column if not exists claim_reminders_sent smallint not null default 0,
    -- When the account was hidden for not being claimed.
    add column if not exists claim_expired_at timestamptz,
    -- What hiding changed, to put back on revive: { url_name, published_site }.
    add column if not exists claim_expired_state jsonb;

create index if not exists business_users_claim_expiry_idx
    on public.business_users (claim_expires_at)
    where claimed_at is null and claim_expires_at is not null;
