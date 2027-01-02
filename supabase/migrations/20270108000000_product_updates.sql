-- "What's new" updates, written at /admin/updates. Safe to run more than once.

create table if not exists public.product_updates (
    id text primary key default gen_random_uuid()::text,
    title text not null,
    intro text not null default '',
    -- Markdown, plus the heading markup in src/features/updates/markup.ts.
    body text not null default '',
    -- Null while it's a draft.
    published_at timestamptz,
    updated_by text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists product_updates_published_idx on public.product_updates (published_at desc);

-- Service role only: drafts stay private, and the dashboard reads the newest on the server.
alter table public.product_updates enable row level security;
revoke all on public.product_updates from anon, authenticated;
grant all on public.product_updates to service_role;

-- The first update, with the id businesses already have marked as seen.
insert into public.product_updates (id, title, intro, body, published_at)
values (
    '2027-01',
    'More control over your bookings',
    'Here’s what we built for you. Everything is ready to use now.',
    $body$## :requests: [Approve bookings yourself](/dashboard/booking-settings/payments)
Don’t take deposits? Have clients send a request, then accept or decline it.

## :website: [A new website builder](/dashboard/booking-site)
Pick a look, then change any section: layouts, fonts, photos, and now every policy card.

## :scheduling: [Smarter scheduling](/dashboard/booking-settings/scheduling)
Breaks, rest between clients, booking limits, and start times that don’t leave gaps you can’t fill.

## :refunds: [Refunds that follow your policy](/dashboard/booking-settings/policies)
Choose a cancellation policy and clients are refunded by it automatically.

## :deals: [Deals](/dashboard/deals)
Put a service, an option or a whole category on sale.

## :share: [Share all your openings](/dashboard/openings)
Post every service at once, as open windows or every single start time.

## :calendar: [Your bookings in your calendar](/dashboard/booking-settings/calendar)
See them in Google, Apple or Outlook Calendar.

## :messages: [Texts and your own wording](/dashboard/booking-settings/messages) {Growth}
Text clients their confirmations and reminders, in your words.$body$,
    '2027-01-01T17:00:00Z'
)
on conflict (id) do nothing;

notify pgrst, 'reload schema';
