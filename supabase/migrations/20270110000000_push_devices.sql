-- Phones that get alerts from the companion app. Safe to run more than once.

create table if not exists public.push_devices (
    -- Expo's address for the app on one phone.
    token text primary key,
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    platform text not null default 'ios',
    -- Which alerts this phone wants: { bookings, changes, payments, waitlist }.
    alerts jsonb not null default '{}'::jsonb,
    -- The last alert sent, to find out later whether the phone still has the app.
    last_ticket text,
    last_ticket_at timestamptz,
    created_at timestamptz not null default now(),
    seen_at timestamptz not null default now()
);
create index if not exists push_devices_business_idx on public.push_devices (business_id);
-- The app's list and its unread count.
create index if not exists notifications_business_created_idx on public.notifications (business_id, created_at desc);

-- Written by the server only.
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant all on public.push_devices to service_role;

notify pgrst, 'reload schema';
