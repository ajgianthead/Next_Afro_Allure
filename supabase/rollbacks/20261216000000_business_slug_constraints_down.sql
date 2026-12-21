-- Undoes supabase/migrations/20261216000000_business_slug_constraints.sql.
-- Not a migration (this folder isn't applied by the Supabase CLI): run it
-- by hand in the SQL editor if the constraint or trigger causes trouble.
-- The app keeps checking names (validateSlug), so nothing is left unchecked.

begin;

drop trigger if exists business_url_name_not_reserved_insert on public.business_users;
drop trigger if exists business_url_name_not_reserved_update on public.business_users;
drop function if exists public.business_url_name_not_reserved();
drop table if exists public.reserved_subdomains;
alter table public.business_users drop constraint if exists business_users_url_name_format;

commit;
