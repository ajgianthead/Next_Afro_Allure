-- Calendar sync (/dashboard/booking-settings/calendar).
--
-- business_calendars: one row per business.
--   feed_token      secret in the private calendar feed URL (/api/calendar/feed/<token>),
--                   which the business subscribes to from Google/Apple/Outlook.
--                   Resetting it makes the old link stop working.
--   feed_show_names whether the feed shows client names (off: service only).
--   import_url      Growth: the secret iCal address of the business's personal
--                   calendar. Its events block booking times; nothing is written back.
-- calendar_busy: the imported busy times (start/end only), refreshed by the
-- Trigger.dev task calendar-import and whenever the business saves or refreshes.
-- Both are read and written with the service role; owners can read their own.

create table if not exists public.business_calendars (
    business_id uuid primary key references public.business_users (business_id) on delete cascade,
    feed_token text unique,
    feed_show_names boolean not null default false,
    import_url text,
    import_status text,
    imported_at timestamptz,
    updated_at timestamptz not null default now()
);

alter table public.business_calendars enable row level security;
drop policy if exists "Businesses read their own calendar settings" on public.business_calendars;
create policy "Businesses read their own calendar settings"
    on public.business_calendars for select
    to authenticated
    using (business_id in (select business_id from public.business_users where user_id = auth.uid()));

create table if not exists public.calendar_busy (
    id bigint generated always as identity primary key,
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    start timestamptz not null,
    "end" timestamptz not null check ("end" > start)
);
create index if not exists calendar_busy_business_idx on public.calendar_busy (business_id, start);

alter table public.calendar_busy enable row level security;
drop policy if exists "Businesses read their own busy times" on public.calendar_busy;
create policy "Businesses read their own busy times"
    on public.calendar_busy for select
    to authenticated
    using (business_id in (select business_id from public.business_users where user_id = auth.uid()));

notify pgrst, 'reload schema';
