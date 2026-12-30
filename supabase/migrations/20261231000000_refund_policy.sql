-- Refund & cancellation policies, booking agreements, and what happened when
-- an appointment was cancelled (src/features/refunds/policy.ts).

-- The business's refund policy: notice windows, cash or credit, a processing
-- fee kept, a late cancellation fee. Null = no policy chosen (refunds stay
-- manual and cancel_day_limit still blocks late cancellations). Each settings
-- save inserts a new business_policies row, so appointments.policy_id keeps
-- the policy the client agreed to.
alter table public.business_policies
    add column if not exists refund_policy jsonb,
    -- What clients agree to at booking besides the policy:
    -- { "requireAge": bool, "photoConsent": bool, "waiver": { "enabled", "title", "text" } }
    add column if not exists agreements jsonb;

alter table public.appointments
    -- The consent record: each agreement's exact text, when, from where.
    add column if not exists agreements jsonb,
    -- When cancelled: who, when, notice, refund/credit/fee per the policy, any override.
    add column if not exists cancellation jsonb,
    -- A card saved at booking without a deposit (Stripe SetupIntent):
    -- { "customer", "payment_method", "setup_intent", "no_show_fee_cents" }
    add column if not exists card_on_file jsonb,
    -- Late cancellation fee charged to the saved card (same lifecycle as no_show_fee_*).
    add column if not exists late_cancel_fee_status text check (late_cancel_fee_status in ('processing', 'succeeded', 'failed')),
    add column if not exists late_cancel_fee_cents integer,
    add column if not exists late_cancel_fee_charge_id text,
    add column if not exists late_cancel_fee_error text;

-- Credit instead of cash: the refund becomes a reward code for the next booking.
alter table public.loyalty_rewards drop constraint if exists loyalty_rewards_source_check;
alter table public.loyalty_rewards
    add constraint loyalty_rewards_source_check check (source in ('program', 'referral', 'manual', 'refund_credit'));
