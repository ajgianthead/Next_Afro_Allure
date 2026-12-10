// What AfroAllure takes from each online payment, in cents.
//
// Pricing depends on the business's plan (see feeTierFor):
//   Free (Starter):    3.9% + 30¢ per payment. AfroAllure pays Stripe's
//                      2.9% + 30¢ out of it and keeps the difference.
//   Pro  (Growth):     Stripe's standard 2.9% + 30¢, passed through at cost.
//                      No AfroAllure platform fee.
// No platform fee on tips, and no fees on payments marked as cash.
//
// Connected accounts are Express accounts where the platform pays Stripe's
// processing fees (controller.fees.payer = "application"): Stripe bills
// AfroAllure 2.9% + 30¢ on every charge, and the application fee below is
// what AfroAllure collects back from the business's payout.
//
// The tier is always worked out on the server from business_users
// (getFeeTier in ./businessPlan), never from anything the browser sends.
//
// Keep this in sync with the pricing shown to businesses: FeeDisclosure,
// /for-businesses, /features/payments, /terms and /refunds.

export type FeeTier = 'FREE' | 'PRO'

export const FREE_FEE_PERCENT = 0.039
export const FREE_FEE_FIXED_CENTS = 30
export const STRIPE_PROCESSING_PERCENT = 0.029
export const STRIPE_PROCESSING_FIXED_CENTS = 30

/** "3.9% + 30¢" — the Free plan's fee, for copy. */
export const FREE_FEE_LABEL = `${(FREE_FEE_PERCENT * 100).toFixed(1)}% + ${FREE_FEE_FIXED_CENTS}¢`
/** "2.9% + $0.30" — standard card processing, what the Pro plan pays. */
export const STRIPE_PROCESSING_LABEL = `${(STRIPE_PROCESSING_PERCENT * 100).toFixed(1)}% + $${(STRIPE_PROCESSING_FIXED_CENTS / 100).toFixed(2)}`

/** How each plan's per-booking fee is described in the app and on the site. */
export const FREE_FEE_COPY = `${FREE_FEE_LABEL} per booking`
export const PRO_FEE_COPY = `Standard card processing only (${STRIPE_PROCESSING_LABEL}) — no platform fee`

/**
 * Subscription statuses that count as a live Pro (Growth) subscription.
 * 'lifetime' is invite-only creator access: Growth for good, no subscription.
 */
const LIVE_PRO_STATUSES = new Set(['active', 'trialing', 'complimentary', 'lifetime'])

/**
 * The fee tier for a business, from its business_users row. Pro only while
 * the plan is Growth AND the subscription is live; anything else (no plan,
 * paused, canceled, past due, unknown) pays the Free tier's fee.
 */
export function feeTierFor(row: { plan_type?: string | null; subscription_status?: string | null } | null | undefined): FeeTier {
    return row?.plan_type === 'GROWTH' && LIVE_PRO_STATUSES.has(row.subscription_status ?? '') ? 'PRO' : 'FREE'
}

/** Stripe's standard US card processing fee (2.9% + 30¢) on a charge. */
export function estimateStripeProcessingFee(amountInCents: number): number {
    const amount = Math.max(0, Math.round(amountInCents))
    if (amount === 0) return 0
    return Math.round(amount * STRIPE_PROCESSING_PERCENT) + STRIPE_PROCESSING_FIXED_CENTS
}

/** The Free tier's fee (3.9% + 30¢) on a payment with no tip in it. */
export function calculateFreeTierFee(amountInCents: number): number {
    const amount = Math.max(0, Math.round(amountInCents))
    if (amount === 0) return 0
    return Math.round(amount * FREE_FEE_PERCENT) + FREE_FEE_FIXED_CENTS
}

/**
 * application_fee_amount for a PaymentIntent.
 *   FREE: 3.9% + 30¢ on the non-tip part; nothing on the tip.
 *   PRO:  Stripe's 2.9% + 30¢ on the whole charge, at cost (Stripe charges
 *         processing on the tip too); no AfroAllure fee.
 * `tipInCents` is the part of the amount that's a tip. Never more than the
 * charge itself (Stripe rejects that).
 */
export function calculateApplicationFee(amountInCents: number, tier: FeeTier, tipInCents = 0): number {
    const amount = Math.max(0, Math.round(amountInCents))
    const tip = Math.min(amount, Math.max(0, Math.round(tipInCents)))
    const fee = tier === 'PRO' ? estimateStripeProcessingFee(amount) : calculateFreeTierFee(amount - tip)
    return Math.min(amount, fee)
}

// Optional instant payouts. Stripe charges AfroAllure 1% (50¢ minimum) plus its
// usual per-payout fee; the fee below is what the business pays. It is set in
// the Stripe Dashboard (Connect → Platform pricing → Instant Payouts) — these
// constants only drive the copy, so keep them in step with that setting.
export const INSTANT_PAYOUT_PERCENT = 0.0175
export const INSTANT_PAYOUT_MIN_CENTS = 100
export const INSTANT_PAYOUT_FEE_LABEL = `${(INSTANT_PAYOUT_PERCENT * 100).toFixed(2).replace(/0$/, '')}% (minimum $${(INSTANT_PAYOUT_MIN_CENTS / 100).toFixed(2)})`
