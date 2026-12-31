-- Service catalog: categories (like add-ons), and recommended services for
-- the rebooking nudge. The old services.categories tags are shown as
-- "Keywords" (search, marketplace, SEO); the column keeps its name.
-- Industries live in business_users.account_settings.industries and option
-- group names inside services.style_options, so they need no columns.

create table if not exists public.service_categories (
    id uuid primary key default gen_random_uuid(),
    business_id uuid not null references public.business_users (business_id) on delete cascade,
    name text not null check (char_length(name) between 1 and 60),
    position integer not null default 0,
    created_at timestamptz not null default now()
);
create index if not exists service_categories_business_idx on public.service_categories (business_id, position);

alter table public.service_categories enable row level security;
drop policy if exists "Businesses manage their own categories" on public.service_categories;
create policy "Businesses manage their own categories"
    on public.service_categories for all
    to authenticated
    using (business_id in (select business_id from public.business_users where user_id = auth.uid()))
    with check (business_id in (select business_id from public.business_users where user_id = auth.uid()));
-- Booking pages and websites read categories with the service role.

alter table public.services
    -- One category per service; null = uncategorized ("More services").
    add column if not exists category_id uuid references public.service_categories (id) on delete set null,
    -- Services the rebooking nudge recommends (null/empty = this service).
    add column if not exists rebook_services uuid[];

-- Make the API see the new columns right away.
notify pgrst, 'reload schema';
