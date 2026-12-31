-- Smart scheduling (src/features/availability/scheduling.ts and slots.ts).
-- How start times are offered and what limits a day/week/month. Null = the
-- defaults: smart scheduling on, a start every 15 minutes, no limits, no rest.
-- Each settings save inserts a new business_policies row, like the rest of the policy.
alter table public.business_policies
add column if not exists scheduling jsonb;

-- Rest after this service (minutes); null = the business's default rest time.
alter table public.services
add column if not exists rest_minutes integer check (
    rest_minutes is null
    or (rest_minutes between 0 and 240)
);

-- Rest after this appointment, fixed when it's booked (the service's or the
-- default); editable from the Day Timeline. Null = the business's default now.
alter table public.appointments
add column if not exists rest_minutes integer check (
    rest_minutes is null
    or (rest_minutes between 0 and 240)
);

-- Breaks live in availabilities.availability_data (week[].breaks and
-- specificBreaks), so no column is needed for them.
