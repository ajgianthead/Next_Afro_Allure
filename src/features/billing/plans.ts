// Growth plan pricing shown across the app. The amounts Stripe actually
// charges live on the Stripe prices (STRIPE_GROWTH_PRICE_ID and
// STRIPE_GROWTH_YEARLY_PRICE_ID) — keep these in step with them.

export type BillingInterval = 'month' | 'year'

export const GROWTH_MONTHLY_CENTS = 3500
export const GROWTH_YEARLY_CENTS = 35000
/** Free trial on Growth for first-time subscribers, monthly or yearly. */
export const TRIAL_DAYS = 30

// SMS Reminders add-on (Growth only). Stripe prices: STRIPE_SMS_PRICE_ID and
// STRIPE_SMS_YEARLY_PRICE_ID. Every text, to a client or the business, counts.
export const SMS_MONTHLY_CENTS = 1000
export const SMS_YEARLY_CENTS = 10000
export const SMS_MONTHLY_TEXTS = 400

/** What a year of monthly billing costs, and what the yearly plan saves against it. */
export const YEARLY_FULL_PRICE_CENTS = GROWTH_MONTHLY_CENTS * 12
export const YEARLY_SAVINGS_CENTS = YEARLY_FULL_PRICE_CENTS - GROWTH_YEARLY_CENTS
/** 70 / 420 = 16.7% — rounded to a whole percent for labels ("Save 17%"). */
export const YEARLY_SAVINGS_PERCENT = Math.round((YEARLY_SAVINGS_CENTS / YEARLY_FULL_PRICE_CENTS) * 100)
/** Whole months the yearly price saves ($70 ÷ $35 = 2). */
export const YEARLY_FREE_MONTHS = Math.floor(YEARLY_SAVINGS_CENTS / GROWTH_MONTHLY_CENTS)

export const dollars = (cents: number) =>
    `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`

/** "$29.17" — the yearly plan expressed per month. */
export const yearlyPerMonth = () => dollars(Math.round(GROWTH_YEARLY_CENTS / 12))

/**
 * Free Starter plan limits. bookingsPerMonth counts every booking made this
 * month, online or added by the business, except cancelled ones.
 */
export const STARTER_LIMITS = {
    availabilitySchedules: 1,
    bookingsPerMonth: 10,
}
