-- Business URL name constraint tests.
--
-- Run against the DEV project after applying 20261216000000_business_slug_constraints.sql:
--   paste into the Supabase SQL editor, or  psql "$DEV_DB_URL" -f supabase/db-tests/business_slug_test.sql
-- Everything runs in one transaction and is ROLLED BACK at the end, so it
-- leaves no data behind. Each check raises an exception on failure; success
-- prints "ALL BUSINESS SLUG TESTS PASSED".

begin;

create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
    if ok is distinct from true then raise exception 'FAILED: %', what; end if;
    raise notice 'ok - %', what;
end $$;

-- True when the statement is refused with a check violation.
create function pg_temp.refused(stmt text) returns boolean language plpgsql as $$
begin
    execute stmt;
    return false;
exception when check_violation then
    return true;
end $$;

do $$
declare
    b record;
begin
    select business_id, url_name into b from public.business_users order by created_at limit 1;
    perform pg_temp.check(b.business_id is not null, 'there is a business to test with');

    perform pg_temp.check(pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', 'Bad_Name', b.business_id)), 'uppercase and underscores are refused');
    perform pg_temp.check(pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', '-kayla', b.business_id)), 'a leading hyphen is refused');
    perform pg_temp.check(pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', 'ka--yla', b.business_id)), 'a double hyphen is refused');
    perform pg_temp.check(pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', 'ab', b.business_id)), 'two characters is too short');
    perform pg_temp.check(pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', 'pricing', b.business_id)), 'a reserved name is refused');
    perform pg_temp.check(pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', 'webhooks', b.business_id)), 'a newly reserved name is refused');

    perform pg_temp.check(not pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', 'kayla-test-slug-123', b.business_id)), 'a good name is accepted');
    perform pg_temp.check(not pg_temp.refused(format('update public.business_users set url_name = url_name, updated_at = now() where business_id = %L', b.business_id)), 'updating other columns is untouched');
end $$;

-- The reserved-name trigger only runs when url_name changes: reserving the
-- business's current name doesn't block updates to anything else.
do $$
declare
    b record;
begin
    select business_id, url_name into b from public.business_users order by created_at limit 1;
    insert into public.reserved_subdomains (name) values (b.url_name) on conflict do nothing;
    perform pg_temp.check(not pg_temp.refused(format('update public.business_users set updated_at = now() where business_id = %L', b.business_id)), 'an update that leaves url_name alone skips the trigger');
    perform pg_temp.check(not pg_temp.refused(format('update public.business_users set url_name = %L where business_id = %L', b.url_name, b.business_id)), 'setting url_name to the same value skips the trigger');
end $$;

do $$ begin raise notice 'ALL BUSINESS SLUG TESTS PASSED'; end $$;

rollback;
