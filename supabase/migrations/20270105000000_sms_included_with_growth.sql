-- Texts are part of Growth (no SMS add-on to buy).
--
-- business_users.sms_enabled used to mirror the add-on on the Stripe
-- subscription. It is now the business's own "text my clients" switch, on by
-- default; texts still need Growth (checked in src/lib/sms/send.ts), the
-- client's consent and the monthly allowance.

alter table public.business_users alter column sms_enabled set default true;
update public.business_users set sms_enabled = true where sms_enabled = false;

-- The business can turn client texts on and off itself.
grant update (sms_enabled) on public.business_users to authenticated;

notify pgrst, 'reload schema';
