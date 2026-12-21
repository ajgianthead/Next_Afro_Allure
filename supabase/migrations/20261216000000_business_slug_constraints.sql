-- Business URL names are subdomains (kayla.afroallure.co). The app already
-- checks them (validateSlug in src/lib/businessSlug.ts); this makes the
-- database refuse a bad one too, whatever writes it.
--
-- 1. Format: 3-63 characters, lowercase a-z, 0-9 and single hyphens, no
--    leading or trailing hyphen. Added NOT VALID: new and changed rows are
--    checked, existing rows aren't until it's validated (a separate, manual
--    step, see docs/domain-migration.md). A NOT VALID check still runs on
--    every UPDATE of a row, so this migration refuses to run while any
--    existing url_name breaks the format: unrelated updates to that business
--    would start failing.
-- 2. Reserved names: AfroAllure's own subdomains, in public.reserved_subdomains.
--    A trigger rejects them when a url_name is inserted or changed (not on
--    other updates). Keep the list in step with RESERVED_SUBDOMAINS
--    (a test compares them).
--
-- Undo: supabase/rollbacks/20261216000000_business_slug_constraints_down.sql

do $$
declare
    bad text;
begin
    select string_agg(url_name, ', ') into bad
    from public.business_users
    where not (url_name ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$' and url_name !~ '--');
    if bad is not null then
        raise exception 'business_users has url_names that break the subdomain format: %. Fix them first.', bad;
    end if;
end $$;

alter table public.business_users
    add constraint business_users_url_name_format
    check (url_name ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$' and url_name !~ '--')
    not valid;

create table if not exists public.reserved_subdomains (
    name text primary key check (name = lower(name))
);

-- Only the trigger reads it (as its owner); nothing in the app needs to.
alter table public.reserved_subdomains enable row level security;
revoke all on public.reserved_subdomains from anon, authenticated;

insert into public.reserved_subdomains (name) values
    ('beta'), ('www'), ('app'), ('api'), ('admin'), ('reminder'), ('reminders'), ('mail'), ('email'), ('notifications'),
    ('dashboard'), ('support'), ('help'), ('status'), ('blog'), ('book'), ('booking'), ('send'), ('smtp'), ('ftp'),
    ('dev'), ('staging'), ('preview'), ('test'), ('demo'), ('docs'), ('cdn'), ('assets'), ('static'), ('images'),
    ('login'), ('register'), ('auth'), ('account'), ('billing'), ('pay'), ('payments'), ('stripe'), ('marketplace'),
    ('afroallure'), ('aa'), ('business'), ('businesses'), ('for-businesses'), ('founding-members'), ('waitlist'),
    ('bounce'), ('mte1'), ('mte2'),
    ('m'), ('mobile'), ('ns1'), ('ns2'), ('mx'), ('webmail'), ('autodiscover'),
    ('pricing'), ('features'), ('for'), ('legal'), ('privacy'), ('terms'), ('about'), ('contact'), ('shop'), ('store'),
    ('postmaster'), ('abuse'), ('webmaster'), ('noreply'), ('sso'), ('oauth'), ('connect'), ('webhooks')
on conflict (name) do nothing;

create or replace function public.business_url_name_not_reserved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if exists (select 1 from public.reserved_subdomains where name = lower(new.url_name)) then
        raise exception 'The name "%" is reserved. Please pick another.', new.url_name
            using errcode = 'check_violation';
    end if;
    return new;
end $$;

revoke all on function public.business_url_name_not_reserved() from public, anon, authenticated;

-- On insert, and on an update only when url_name actually changes.
create trigger business_url_name_not_reserved_insert
    before insert on public.business_users
    for each row execute function public.business_url_name_not_reserved();

create trigger business_url_name_not_reserved_update
    before update of url_name on public.business_users
    for each row
    when (new.url_name is distinct from old.url_name)
    execute function public.business_url_name_not_reserved();
