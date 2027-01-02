-- One-time ids for requests from the companion app, so a double tap or a
-- retry on a weak signal never books, bills or refunds twice. Safe to run
-- more than once.

create table if not exists public.mobile_requests (
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    key text not null,
    -- What was asked ("POST /appointments"), so an id can't be reused for something else.
    request text not null,
    -- Null while the first try is still running.
    status integer,
    response jsonb,
    created_at timestamptz not null default now(),
    primary key (business_id, key)
);
create index if not exists mobile_requests_created_idx on public.mobile_requests (created_at);

-- Written by the server only.
alter table public.mobile_requests enable row level security;
revoke all on public.mobile_requests from anon, authenticated;
grant all on public.mobile_requests to service_role;

notify pgrst, 'reload schema';
