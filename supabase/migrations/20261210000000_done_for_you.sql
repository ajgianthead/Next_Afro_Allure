-- Done-for-you setup: accounts the founder creates for stylists, invites they
-- claim by setting a password, and invite-only lifetime (creator) access.
--
-- Lifetime access is business_users.subscription_status = 'lifetime' with
-- plan_type = 'GROWTH'; the columns below record why and when.

alter table public.business_users
    -- Where the account came from: 'self' (signed up), 'dm_ad' (ad funnel) or 'admin' (created for them).
    add column if not exists account_source text not null default 'self',
    -- How the owner agreed to have an account made for them, e.g. "Instagram DM, Dec 9".
    add column if not exists consent_note text,
    add column if not exists invited_at timestamptz,
    add column if not exists invite_count integer not null default 0,
    -- When the owner set their password and accepted the terms.
    add column if not exists claimed_at timestamptz,
    add column if not exists lifetime_granted_at timestamptz,
    add column if not exists lifetime_reason text,
    -- Private to the admin.
    add column if not exists admin_notes text;

create index if not exists business_users_account_source_idx on public.business_users (account_source);
create index if not exists business_users_lifetime_idx on public.business_users (subscription_status) where subscription_status = 'lifetime';

-- Admin history: one admin_logs row per change made for a business.
create index if not exists admin_logs_business_idx on public.admin_logs ((details->>'business_id'), created_at desc);

-- No grants: owners update business_users only through the columns granted to
-- them (see 20261005000000_row_level_security.sql), so none of these, and not
-- subscription_status, can be changed from their own session.

-- Accounts from the ad funnel were tagged in auth metadata only.
update public.business_users b
   set account_source = 'dm_ad'
  from auth.users u
 where u.id = b.user_id
   and u.raw_user_meta_data->>'signup_source' = 'dm_booking_ad'
   and b.account_source = 'self';
