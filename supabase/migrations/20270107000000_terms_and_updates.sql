-- Agreeing to updated terms, and "What's new" shown once. Safe to run more than once.

alter table public.business_users
    -- The version of the Terms and Privacy Policy the owner last agreed to (src/features/updates/terms.ts).
    add column if not exists terms_version text,
    -- The newest product update they've been shown (src/features/updates/releases.ts).
    add column if not exists last_update_seen text;

-- One row each time an owner agrees, kept as the record of it.
create table if not exists public.terms_acceptances (
    id uuid primary key default gen_random_uuid(),
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    user_id uuid not null,
    version text not null,
    ip_address text,
    accepted_at timestamptz not null default now(),
    unique (business_id, version)
);
alter table public.terms_acceptances enable row level security;
revoke all on public.terms_acceptances from anon, authenticated;
grant select on public.terms_acceptances to authenticated;
drop policy if exists "Owners see their own acceptances" on public.terms_acceptances;
create policy "Owners see their own acceptances" on public.terms_acceptances
    for select to authenticated using (user_id = (select auth.uid()));
-- Written with the service role only.

-- Make the API see the new columns right away.
notify pgrst, 'reload schema';
