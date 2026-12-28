-- Websites the admin builds for a stylist before they have an account
-- ("prospects"). The account is only created when the owner claims the site:
-- they open the claim link emailed to them, set a password and accept the
-- terms. Until then the site shows at /preview/<code> (not indexed) and its
-- web address is held for them. Unclaimed prospects expire like admin-made
-- accounts (src/features/claimExpiry): reminders 3 days and 1 day before,
-- hidden at expiry, deleted 30 days later.
--
-- Only the service role reads or writes this table (admin pages, the claim
-- flow, the claim-expiry task): RLS is on with no policies.

create table if not exists public.prospect_sites (
    id uuid primary key default gen_random_uuid(),
    -- Public, unguessable: /preview/<code> and /claim/<code>.
    code text not null unique,
    business_name text not null,
    -- Held while the prospect is active; null once claimed or expired.
    url_name text unique,
    -- The setup (GuestSetup: name, address, weekly hours, services).
    setup jsonb not null,
    -- The builder page (null until the builder first saves).
    page jsonb,
    timezone text not null default 'America/New_York',
    -- AdminPlanChoice applied when the account is created.
    plan jsonb not null,
    owner_email text,
    consent_note text,
    -- The secret in the emailed claim link (proves the owner has the email).
    -- Kept as is so every email to the owner carries the same working link.
    claim_token text,
    status text not null default 'draft' check (status in ('draft', 'sent', 'claimed', 'expired')),
    sent_at timestamptz,
    send_count integer not null default 0,
    expires_at timestamptz,
    reminders_sent smallint not null default 0,
    expired_at timestamptz,
    -- What expiry released, to restore on revive: { url_name }.
    expired_state jsonb,
    claimed_at timestamptz,
    claimed_business_id uuid references public.business_users (business_id) on delete set null,
    created_by text not null,
    admin_notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists prospect_sites_status_idx on public.prospect_sites (status, expires_at);

alter table public.prospect_sites enable row level security;
revoke all on public.prospect_sites from anon, authenticated;

-- A prospect's web address can't be taken by a signup or a rename while it's held.
-- (The app checks too; this catches anything else that writes url_name.)
create or replace function public.url_name_not_held_by_prospect()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if new.url_name is distinct from coalesce(old.url_name, '')
       and exists (select 1 from public.prospect_sites p where p.url_name = new.url_name) then
        raise exception 'That web address is taken.' using errcode = 'unique_violation';
    end if;
    return new;
end $$;

drop trigger if exists business_users_url_name_prospect on public.business_users;
create trigger business_users_url_name_prospect
    before insert or update of url_name on public.business_users
    for each row execute function public.url_name_not_held_by_prospect();

revoke execute on function public.url_name_not_held_by_prospect() from public, anon, authenticated;
