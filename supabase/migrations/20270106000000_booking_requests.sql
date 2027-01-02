-- Booking requests: a business without deposits can accept or decline each
-- online booking itself. Safe to run more than once.

alter table public.business_policies
    -- Online bookings wait for the business to accept them (only without a deposit).
    add column if not exists manual_approval boolean not null default false;

alter table public.appointments
    -- Set on bookings that wait for the business: when the request runs out.
    add column if not exists approval_expires_at timestamptz,
    -- 'accepted', 'declined', 'expired' or 'withdrawn'; null while waiting.
    add column if not exists approval_outcome text
        check (approval_outcome in ('accepted', 'declined', 'expired', 'withdrawn'));

create index if not exists appointments_open_requests_idx
    on public.appointments (business, approval_expires_at)
    where approval_expires_at is not null and approval_outcome is null;

-- Gives a deal use back when a request isn't accepted (the reverse of deal_use).
create or replace function public.deal_unuse(p_deal uuid)
returns void
language sql
security definer
set search_path = public
as $$
    update public.deals set uses = greatest(uses - 1, 0) where id = p_deal;
$$;
revoke all on function public.deal_unuse(uuid) from public, anon, authenticated;

-- An older cleanup function cancels anything PENDING for a day. Requests have
-- their own expiry (with emails), so it leaves them alone. Its body is kept as
-- it is in this database; only the condition is added.
do $$
declare
    def text;
begin
    select pg_get_functiondef(p.oid) into def
      from pg_proc p
     where p.proname = 'expire_pending_appointments' and p.pronamespace = 'public'::regnamespace
     limit 1;
    if def is not null and def not like '%approval_expires_at%' then
        execute replace(def, 'status = ''PENDING''', 'status = ''PENDING'' AND approval_expires_at IS NULL');
    end if;
end $$;

-- Make the API see the new columns right away.
notify pgrst, 'reload schema';
