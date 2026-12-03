// What AfroAllure takes from each online payment, in cents.
//
// Pricing: every plan (Starter and Growth) pays one platform fee of
// 3.9% + 30¢ per payment. There is no separate card processing fee for the
// business, and no fee on tips or on payments marked as cash.
//
// Connected accounts are Express accounts where the platform pays Stripe's
// processing fees (controller.fees.payer = "application"). Stripe bills
// AfroAllure its 2.9% + 30¢ on every charge; the application fee below is
// what AfroAllure collects, so AfroAllure keeps about 1% of each payment.
// On the tip part of a charge AfroAllure takes nothing and pays Stripe's
// processing itself.
//
// Keep this in sync with the pricing shown to businesses: FeeDisclosure,
// /for-businesses, /features/payments, /terms and /refunds.

export const PLATFORM_FEE_PERCENT = 0.039
export const PLATFORM_FEE_FIXED_CENTS = 30
/** "3.9% + 30¢", for copy. */
export const PLATFORM_FEE_LABEL = `${(PLATFORM_FEE_PERCENT * 100).toFixed(1)}% + ${PLATFORM_FEE_FIXED_CENTS}¢`

/** Stripe's standard US card processing (2.9% + 30¢). Paid by AfroAllure; used only for internal margin reporting. */
export const STRIPE_PROCESSING_PERCENT = 0.029
export const STRIPE_PROCESSING_FIXED_CENTS = 30

/** AfroAllure's platform fee on a payment with no tip in it. */
export function calculatePlatformFee(amountInCents: number): number {
    const amount = Math.max(0, Math.round(amountInCents))
    if (amount === 0) return 0
    return Math.round(amount * PLATFORM_FEE_PERCENT) + PLATFORM_FEE_FIXED_CENTS
}

/** What Stripe charges AfroAllure to process a charge. */
export function estimateStripeProcessingFee(amountInCents: number): number {
    return Math.round(amountInCents * STRIPE_PROCESSING_PERCENT) + STRIPE_PROCESSING_FIXED_CENTS
}

/**
 * application_fee_amount for a PaymentIntent.
 * `tipInCents` is the part of the amount that's a tip — no fee on tips.
 * Never more than the charge itself (Stripe rejects that).
 */
export function calculateApplicationFee(amountInCents: number, tipInCents = 0): number {
    const amount = Math.max(0, Math.round(amountInCents))
    const tip = Math.min(amount, Math.max(0, Math.round(tipInCents)))
    return Math.min(amount, calculatePlatformFee(amount - tip))
}

// Optional instant payouts. Stripe charges AfroAllure 1% (50¢ minimum) plus its
// usual per-payout fee; the fee below is what the business pays. It is set in
// the Stripe Dashboard (Connect → Platform pricing → Instant Payouts) — these
// constants only drive the copy, so keep them in step with that setting.
export const INSTANT_PAYOUT_PERCENT = 0.0175
export const INSTANT_PAYOUT_MIN_CENTS = 100
export const INSTANT_PAYOUT_FEE_LABEL = `${(INSTANT_PAYOUT_PERCENT * 100).toFixed(2).replace(/0$/, '')}% (minimum $${(INSTANT_PAYOUT_MIN_CENTS / 100).toFixed(2)})`
