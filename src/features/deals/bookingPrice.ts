// What a booking costs once deals and the processing fee are in: one function
// for the booking page, the Stripe deposit and the server that books, so the
// three always agree.
//
// The deposit is worked out on the price after the "open" deal (one anybody
// gets: no code, not new-client-only), so the browser can show exactly what
// Stripe will charge. Code and new-client deals, rewards and referral
// discounts come off the balance.

import type { DateTime } from 'luxon'
import type { FeeTier } from '@/lib/fees'
import { calculateDeposit, type DepositPolicy } from '@/features/services/pricing'
import { bestDeal, type Deal } from './deals'
import { processingFeeCents, type ProcessingFee } from './processingFee'

export interface PriceInput {
    /** Quote.styleCents (service price with options) and Quote.totalCents. */
    styleCents: number
    totalCents: number
    serviceId: string
    categoryId?: string | null
    optionKey?: string | null
    start?: DateTime | null
    today: string
    growth: boolean
    deals: Deal[]
    fee: ProcessingFee | null
    tier: FeeTier
    deposit?: DepositPolicy | null
}

export interface BookingPrice {
    /** Before any deal. */
    listCents: number
    deal: Deal | null
    dealCents: number
    /** After the deal, before the fee. */
    subtotalCents: number
    feeCents: number
    /** What the client pays in all (subtotal + fee). */
    totalCents: number
    /** Due now to book (cents; 0 = none). */
    depositCents: number
}

/**
 * Prices a booking. `code` / `isNewClient` add the client's own deals (server
 * side, or a code they checked); the deposit never depends on them.
 */
export function bookingPrice(input: PriceInput, client: { code?: string | null; isNewClient?: boolean | null } = {}): BookingPrice {
    const ctx = { serviceId: input.serviceId, categoryId: input.categoryId, optionKey: input.optionKey, start: input.start, today: input.today, growth: input.growth }
    const open = bestDeal(input.deals, ctx, input.styleCents)
    const mine = client.code || client.isNewClient ? bestDeal(input.deals, { ...ctx, code: client.code, isNewClient: client.isNewClient }, input.styleCents) : open
    const best = mine ?? open
    const dealCents = best?.cents ?? 0
    const subtotalCents = Math.max(0, input.totalCents - dealCents)
    const feeCents = processingFeeCents(input.fee, subtotalCents, input.tier)
    const depositCents = calculateDeposit(input.deposit, Math.max(0, input.totalCents - (open?.cents ?? 0)))
    return { listCents: input.totalCents, deal: best?.deal ?? null, dealCents, subtotalCents, feeCents, totalCents: subtotalCents + feeCents, depositCents }
}
