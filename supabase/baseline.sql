-- Run ONCE per database, in the Supabase SQL editor, before turning on
-- automatic migrations (docs/deploys.md). Safe to run again.
--
-- Migrations used to be pasted in by hand, so the database has no record of
-- which ones ran. This looks for what each one creates, records the ones it
-- finds, and lists them all. It changes nothing in your app's own tables.
--
-- Read the "result" column: everything "ran" is fine. Ones marked "will run on
-- the next deploy" are new. For "MISSING: safe to run now", paste that file from
-- supabase/migrations into the editor, run it, then run this again. If any says
-- "LOOK AT THIS", stop: don't turn on automatic migrations until it's sorted out.

create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text not null primary key);
alter table supabase_migrations.schema_migrations
    add column if not exists statements text[],
    add column if not exists name text;

create or replace function pg_temp.col(t text, c text) returns boolean language sql as
    $$ select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = c) $$;
create or replace function pg_temp.rel(r text) returns boolean language sql as
    $$ select to_regclass('public.' || r) is not null $$;
create or replace function pg_temp.fn(f text) returns boolean language sql as
    $$ select exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = f) $$;
create or replace function pg_temp.storage_policy(p text) returns boolean language sql as
    $$ select exists (select 1 from pg_policies where schemaname = 'storage' and policyname = p) $$;
-- The function exists and signed-in visitors can't call it.
create or replace function pg_temp.closed(f text) returns boolean language sql as
    $$ select coalesce((select bool_and(not has_function_privilege('authenticated', oid, 'execute')) from pg_proc where pronamespace = 'public'::regnamespace and proname = f), false) $$;

drop table if exists pg_temp.found;
create temporary table found as
    select version, name, coalesce(ran, false) as ran from (values
        ('20260930000000', 'add_consent_columns', pg_temp.col('business_users','unsubscribe_token')),
        ('20261001000000', 'admin_dashboard', pg_temp.rel('support_tickets') and pg_temp.col('business_users','subscription_status')),
        ('20261002000000', 'refund_sync', pg_temp.col('appointments','refunded_at')),
        ('20261003000000', 'refunds', pg_temp.rel('refunds') and pg_temp.fn('refresh_appointment_refund_totals')),
        ('20261004000000', 'business_subdomain_slugs', pg_temp.rel('business_users_legacy_url_names_idx')),
        ('20261005000000', 'row_level_security', pg_temp.fn('is_business_owner') and (select relrowsecurity from pg_class where oid = to_regclass('public.appointments'))),
        ('20261006000000', 'style_options', pg_temp.col('services','style_options') and pg_temp.col('appointments','acknowledged_at')),
        ('20261007000000', 'loyalty', pg_temp.rel('loyalty_ledger') and pg_temp.col('appointments','discount_cents')),
        ('20261008000000', 'booking_waitlist', pg_temp.rel('booking_waitlist') and pg_temp.col('appointments','waitlist_notified_at')),
        ('20261009000000', 'rebook_nudges', pg_temp.col('services','rebook_weeks') and pg_temp.rel('appointments_rebook_due_idx')),
        ('20261010000000', 'no_show_fees', pg_temp.col('appointments','no_show_fee_charged_at')),
        ('20261011000000', 'late_fees', pg_temp.col('appointments','late_fee_added_at')),
        ('20261012000000', 'paid_plans', pg_temp.rel('business_users_complimentary_idx')),
        ('20261013000000', 'sms_addon', pg_temp.rel('sms_opt_outs') and pg_temp.fn('release_sms_slot')),
        ('20261014000000', 'tips', pg_temp.col('appointments','tip_cents')),
        ('20261024000000', 'template_sites', pg_temp.col('web_editors','site_data') and pg_temp.storage_policy('owner deletes site media')),
        ('20261026000000', 'referrals', pg_temp.rel('referral_rewards') and pg_temp.fn('referral_attribute')),
        ('20261026000001', 'business_clients_unique_pair', pg_temp.rel('business_clients_business_client_key')),
        ('20261027000000', 'referral_discount_cap', coalesce((select prosrc like '%case when appt.require_deposit then coalesce(appt.deposit_price%' from pg_proc where pronamespace = 'public'::regnamespace and proname = 'referral_attribute'), false)),
        ('20261029000000', 'no_overlapping_bookings', exists (select 1 from pg_constraint where conname = 'no_overlapping_bookings')),
        ('20261031000000', 'referral_matching', pg_temp.fn('referral_email')),
        ('20261101000000', 'storage_policies', pg_temp.fn('owns_business_folder') and pg_temp.storage_policy('owner uploads editor media')),
        ('20261101000001', 'revoke_definer_functions', pg_temp.closed('claim_sms_slot')),
        ('20261102000000', 'builder_pages', pg_temp.col('web_editors','builder_published_at')),
        ('20261210000000', 'done_for_you', pg_temp.col('business_users','lifetime_reason') and pg_temp.rel('admin_logs_business_idx')),
        ('20261216000000', 'business_slug_constraints', pg_temp.rel('reserved_subdomains') and pg_temp.fn('business_url_name_not_reserved')),
        ('20261227000000', 'keep_growth_motion', pg_temp.rel('business_users_claim_expiry_idx')),
        ('20261227000001', 'claim_expiry', pg_temp.rel('business_users_claim_expiry_idx')),
        ('20261228000000', 'prospect_sites', pg_temp.rel('prospect_sites') and pg_temp.fn('url_name_not_held_by_prospect')),
        ('20261229000000', 'site_preview_codes', pg_temp.col('web_editors','preview_code')),
        ('20261230000000', 'booking_release', pg_temp.rel('booking_release_signups') and pg_temp.col('business_policies','booking_window')),
        ('20261231000000', 'refund_policy', pg_temp.col('business_policies','refund_policy') and pg_temp.col('appointments','late_cancel_fee_error')),
        ('20270101000000', 'smart_scheduling', pg_temp.col('business_policies','scheduling') and pg_temp.col('appointments','rest_minutes')),
        ('20270102000000', 'service_catalog', pg_temp.rel('service_categories') and pg_temp.col('services','rebook_services')),
        ('20270103000000', 'deals_processing_fee', pg_temp.rel('deals') and pg_temp.col('appointments','processing_fee_cents')),
        ('20270104000000', 'calendar_sync', pg_temp.rel('business_calendars') and pg_temp.rel('calendar_busy')),
        ('20270105000000', 'sms_included_with_growth', (select column_default = 'true' from information_schema.columns where table_schema = 'public' and table_name = 'business_users' and column_name = 'sms_enabled')),
        ('20270106000000', 'booking_requests', pg_temp.col('business_policies','manual_approval') and pg_temp.fn('deal_unuse')),
        ('20270107000000', 'terms_and_updates', pg_temp.rel('terms_acceptances') and pg_temp.col('business_users','last_update_seen')),
        ('20270108000000', 'product_updates', pg_temp.rel('product_updates'))
    ) as m (version, name, ran);

insert into supabase_migrations.schema_migrations (version, name)
    select version, name from found where ran
on conflict (version) do nothing;

select f.version, f.name,
       case when f.ran then 'ran'
            when f.version > (select max(version) from found where ran) then 'will run on the next deploy'
            -- Nothing newer touches what these two create.
            when f.version in ('20261004000000', '20261216000000') then 'MISSING: safe to run now (paste that file in, then run this again)'
            else 'LOOK AT THIS: missing, but newer ones ran' end as result
  from found f
 order by f.version;
