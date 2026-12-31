-- Deals (/dashboard/deals) and the optional processing fee.
--
-- A deal takes money off the service price (with its options) for the
-- services, category or options it targets. Codes, new-client-only, day/time
-- windows and usage limits are Growth extras (checked in the app). Deals
-- never stack with loyalty rewards or referral discounts: the bigger one wins.
--
-- The processing fee is a booking setting (business_policies.processing_fee)
-- and the amount charged on each booking is kept on the appointment, inside
-- amount_due, so payment links and receipts show it as its own line.

create table if not exists public.deals (
    id uuid primary key default gen_random_uuid(),
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    name text not null check (char_length(name) between 1 and 80),
    -- 'percent' (value = 1-100) or 'amount' (value = cents off).
    kind text not null check (kind in ('percent', 'amount')),
    value integer not null check (value > 0),
    -- What it applies to: {"type":"all"} | {"type":"services","serviceIds":[...]}
    -- | {"type":"category","categoryIds":[...]} | {"type":"options","serviceId":"...","keys":["size|length", ...]}
    target jsonb not null default '{"type":"all"}'::jsonb,
    -- Appointments on these dates (business's own calendar); null = open-ended.
    starts_on date,
    ends_on date,
    -- Growth: a code the client types; null = applies by itself.
    code text,
    -- Growth: first visit with this business only.
    new_clients_only boolean not null default false,
    -- Growth: weekdays (1 = Monday … 7 = Sunday; empty = every day) and a time window ("HH:mm").
    days smallint[] not null default '{}',
    from_time text,
    to_time text,
    -- Growth: stops after this many bookings; uses counts them.
    max_uses integer check (max_uses is null or max_uses > 0),
    uses integer not null default 0,
    active boolean not null default true,
    created_at timestamptz not null default now()
);
create index if not exists deals_business_idx on public.deals (business_id, active);
create unique index if not exists deals_business_code_idx on public.deals (business_id, upper(code)) where code is not null;

alter table public.deals enable row level security;
drop policy if exists "Businesses manage their own deals" on public.deals;
create policy "Businesses manage their own deals"
    on public.deals for all
    to authenticated
    using (business_id in (select business_id from public.business_users where user_id = auth.uid()))
    with check (business_id in (select business_id from public.business_users where user_id = auth.uid()));
-- Booking pages, websites and openings read deals with the service role.

-- Counts a use; false when the deal is used up (atomic, so a limit can't be passed).
create or replace function public.deal_use(p_deal uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
    with u as (
        update public.deals set uses = uses + 1
         where id = p_deal and active and (max_uses is null or uses < max_uses)
        returning id
    )
    select exists (select 1 from u);
$$;
revoke all on function public.deal_use(uuid) from public, anon, authenticated;

alter table public.business_policies
    -- {"mode":"off"|"cover"|"percent"|"flat","percent":n,"flatCents":n}; null = off.
    add column if not exists processing_fee json;

alter table public.appointments
    -- The deal taken off this booking (discount_cents holds the amount).
    add column if not exists deal_id uuid references public.deals (id) on delete set null,
    -- Processing fee charged on this booking, included in amount_due.
    add column if not exists processing_fee_cents integer not null default 0;

-- Make the API see the new columns right away.
notify pgrst, 'reload schema';
