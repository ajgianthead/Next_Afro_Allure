// The optional processing fee a business can add to bookings (Booking
// Settings → Payments). Off by default.
//
// - It's a booking fee on every booking, whatever the client pays with (cash
//   too), so it is not a card surcharge.
// - It's never more than the card fees the business would actually pay on the
//   booking: AfroAllure's 3.9% + 30¢ on Starter, Stripe's 2.9% + 30¢ on Growth.
// - Clients see it before they book, as its own "Processing fee" line.
// - California businesses show all-in prices (fee included in every price
//   shown), as California's price-display law requires.

import { FREE_FEE_FIXED_CENTS, FREE_FEE_PERCENT, STRIPE_PROCESSING_FIXED_CENTS, STRIPE_PROCESSING_PERCENT, type FeeTier } from '@/lib/fees'

export type ProcessingFeeMode = 'off' | 'cover' | 'percent' | 'flat'

export interface ProcessingFee {
    mode: ProcessingFeeMode
    /** For 'percent' (0.1-10). */
    percent: number
    /** For 'flat'. */
    flatCents: number
}

export const NO_PROCESSING_FEE: ProcessingFee = { mode: 'off', percent: 3, flatCents: 200 }

export function parseProcessingFee(raw: unknown): ProcessingFee {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const mode: ProcessingFeeMode = r.mode === 'cover' || r.mode === 'percent' || r.mode === 'flat' ? r.mode : 'off'
    const percent = Number(r.percent)
    const flat = Math.round(Number(r.flatCents))
    return {
        mode,
        percent: Number.isFinite(percent) && percent > 0 ? Math.min(10, Math.round(percent * 10) / 10) : NO_PROCESSING_FEE.percent,
        flatCents: Number.isFinite(flat) && flat > 0 ? Math.min(10_000, flat) : NO_PROCESSING_FEE.flatCents,
    }
}

export function processingFeeProblem(fee: ProcessingFee): string | null {
    if (fee.mode === 'percent' && (fee.percent <= 0 || fee.percent > 10)) return 'The processing fee percent must be between 0.1 and 10.'
    if (fee.mode === 'flat' && fee.flatCents < 1) return 'Enter the processing fee amount.'
    return null
}

/**
 * The card fees on a booking, grossed up so the business keeps the full
 * price: what "cover my fees exactly" charges, and the cap for the others.
 */
export function cardFeesCents(subtotalCents: number, tier: FeeTier): number {
    const amount = Math.max(0, Math.round(subtotalCents))
    if (!amount) return 0
    const rate = tier === 'PRO' ? STRIPE_PROCESSING_PERCENT : FREE_FEE_PERCENT
    const fixed = tier === 'PRO' ? STRIPE_PROCESSING_FIXED_CENTS : FREE_FEE_FIXED_CENTS
    return Math.ceil((amount * rate + fixed) / (1 - rate))
}

/** The fee charged on a booking's price (after any discount). */
export function processingFeeCents(fee: ProcessingFee | null | undefined, subtotalCents: number, tier: FeeTier): number {
    if (!fee || fee.mode === 'off' || subtotalCents <= 0) return 0
    const cap = cardFeesCents(subtotalCents, tier)
    const raw = fee.mode === 'cover' ? cap : fee.mode === 'percent' ? Math.round(subtotalCents * fee.percent / 100) : fee.flatCents
    return Math.max(0, Math.min(raw, cap))
}

/** Whether prices are shown all-in (fee included): California businesses. */
export function showsAllInPrices(state: unknown): boolean {
    const s = typeof state === 'string' ? state.trim().toLowerCase() : ''
    return s === 'ca' || s === 'california'
}

/** "Covers card fees (3.9% + 30¢)" style text for the settings page. */
export function describeProcessingFee(fee: ProcessingFee, tier: FeeTier): string {
    switch (fee.mode) {
        case 'off': return 'No processing fee'
        case 'cover': return tier === 'PRO' ? 'Covers card fees exactly (2.9% + 30¢)' : 'Covers card fees exactly (3.9% + 30¢)'
        case 'percent': return `${fee.percent}% of the booking, up to your card fees`
        case 'flat': return `$${(fee.flatCents / 100).toFixed(2)} per booking, up to your card fees`
    }
}

/** A price as shown to clients: with the fee in for all-in (California) businesses. */
export function shownCents(pricing: { allIn: boolean; fee: ProcessingFee; tier: FeeTier } | null | undefined, cents: number): number {
    return pricing?.allIn ? cents + processingFeeCents(pricing.fee, cents, pricing.tier) : cents
}
