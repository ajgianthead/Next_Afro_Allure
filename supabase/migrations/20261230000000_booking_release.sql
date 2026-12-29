-- When clients can book (Booking settings): besides the rolling book-ahead
-- value, bookings can open a month at a time (on day D at time T the next
-- month(s) open) or through a date. Null keeps the rolling window. The
-- booking page and the booking insert both check it
-- (src/features/automatedBooking/bookingWindow.ts).
alter table public.business_policies
    add column if not exists booking_window jsonb;

-- "Tell me when bookings open": clients who asked to hear when the next dates
-- open. The hourly booking-release task emails them once the release passes.
-- Only the service role reads or writes it (public action + the task).
create table if not exists public.booking_release_signups (
    id uuid primary key default gen_random_uuid(),
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    email text not null,
    first_name text,
    release_at timestamptz not null,
    created_at timestamptz not null default now(),
    notified_at timestamptz,
    unique (business_id, email, release_at)
);
create index if not exists booking_release_signups_due_idx on public.booking_release_signups (release_at) where notified_at is null;
alter table public.booking_release_signups enable row level security;
revoke all on public.booking_release_signups from anon, authenticated;
