// Deals and the processing fee on an online booking (server side).
// Server-only helpers, not server actions.
//
// No stacking: a booking gets one discount, a deal, a loyalty reward or a
// referral discount, whichever saves the client the most.

import type { SupabaseClient } from '@supabase/supabase-js'
import { DateTime } from 'luxon'
import { hasColumn } from '@/lib/db/columns'
import { gridKey, type Quote } from '@/features/services/pricing'
import { isRewardUsable, normalizeRewardCode, rewardDiscountCents, rewardFromRow } from '@/features/loyalty/loyalty'
import { normalizeReferralCode } from '@/features/referrals/referrals'
import { bookingPrice, type BookingPrice } from '../bookingPrice'
import { processingFeeCents } from '../processingFee'
import { isNewClient, loadPricingSetup, type PricingSetup } from './load'

type Db = SupabaseClient<any, any, any>

export interface PricedBooking {
    /** The deals/fee columns exist (migration ran); otherwise no deals or fee. */
    ready: boolean
    setup: PricingSetup
    /** Without the client's own deals: the deposit comes from here. */
    open: BookingPrice
    /** With the client's code and new-client deals. */
    mine: BookingPrice
}

export function optionKeyOf(quote: Pick<Quote, 'selectedOptions'>): string | null {
    const o = quote.selectedOptions
    return o ? gridKey(o.size?.id, o.length?.id) : null
}

export async function priceOnlineBooking(db: Db, args: {
    businessId: string
    service: Record<string, any>
    quote: Quote
    start: string
    policyRow: Record<string, any> | null
    contact?: { email: string; phone: string }
    code?: string | null
}): Promise<PricedBooking> {
    const ready = await hasColumn('appointments', 'processing_fee_cents')
    const setup = await loadPricingSetup(db, args.businessId, args.policyRow)
    if (!ready) { setup.deals = []; setup.fee = { ...setup.fee, mode: 'off' } }
    const input = {
        styleCents: args.quote.styleCents,
        totalCents: args.quote.totalCents,
        serviceId: args.service.id,
        categoryId: args.service.category_id ?? null,
        optionKey: optionKeyOf(args.quote),
        start: DateTime.fromISO(args.start).setZone(setup.zone),
        today: setup.today,
        growth: setup.growth,
        deals: setup.deals,
        fee: setup.fee,
        tier: setup.tier,
        deposit: args.policyRow?.deposit ?? null,
    }
    const open = bookingPrice(input)
    const needsNewClient = setup.deals.some(d => d.newClientsOnly)
    const fresh = needsNewClient && args.contact ? await isNewClient(db, args.businessId, args.contact.email, args.contact.phone) : null
    const mine = bookingPrice(input, { code: args.code, isNewClient: fresh })
    return { ready, setup, open, mine }
}

/**
 * Roughly what a referral link or reward code would take off (for choosing
 * between it and a deal). The real discount is worked out when it's applied.
 */
export async function codeDiscountEstimate(db: Db, businessId: string, opts: { referralCode?: string | null; rewardCode?: string | null; billCents: number }): Promise<number> {
    let best = 0
    const referral = normalizeReferralCode(opts.referralCode)
    if (referral) {
        const { data: prog } = await db.from('referral_programs').select('*').eq('business_id', businessId).maybeSingle()
        const { data: code } = await db.from('referral_codes').select('id').eq('business_id', businessId).eq('code', referral).maybeSingle()
        if (prog?.enabled && code && ['both', 'friend'].includes(prog.recipients)) {
            best = Math.max(best, prog.reward_type === 'amount_off' ? Number(prog.reward_value) : Math.round(opts.billCents * Number(prog.reward_value) / 100))
        }
    }
    const reward = normalizeRewardCode(opts.rewardCode ?? '')
    if (reward) {
        const { data: row } = await db.from('loyalty_rewards').select('*').eq('business_id', businessId).eq('code', reward).maybeSingle()
        if (row && isRewardUsable(rewardFromRow(row))) best = Math.max(best, rewardDiscountCents(rewardFromRow(row), opts.billCents))
    }
    return Math.min(best, opts.billCents)
}

/**
 * After a referral or reward was (or wasn't) applied to a booking made
 * without its deal: puts the deal on when nothing else was, and brings the
 * processing fee in line with the final price.
 */
export async function settleBookingPrice(db: Db, appointmentId: string, priced: PricedBooking, dealLeftOff: boolean): Promise<Record<string, any> | null> {
    if (!priced.ready) return null
    const { data: appt } = await db.from('appointments').select('*').eq('id', appointmentId).maybeSingle()
    if (!appt) return null
    const list = priced.mine.listCents
    let discount = Number(appt.discount_cents ?? 0)
    const update: Record<string, unknown> = {}
    if (dealLeftOff && discount === 0 && priced.mine.deal && priced.mine.dealCents > 0) {
        const { data: used } = await db.rpc('deal_use', { p_deal: priced.mine.deal.id })
        if (used) {
            discount = priced.mine.dealCents
            update.deal_id = priced.mine.deal.id
            update.discount_cents = discount
        }
    }
    const oldFee = Number(appt.processing_fee_cents ?? 0)
    const fee = processingFeeCents(priced.setup.fee, Math.max(0, list - discount), priced.setup.tier)
    const amountDue = Number(appt.amount_due) - (Number(update.discount_cents ?? 0)) + (fee - oldFee)
    if (fee === oldFee && update.discount_cents == null) return appt
    update.processing_fee_cents = fee
    update.amount_due = amountDue
    const { data } = await db.from('appointments').update(update).eq('id', appointmentId).eq('amount_due', appt.amount_due).select('*').maybeSingle()
    return data ?? appt
}
