// What the business has earned through online payments, straight from its own
// Stripe account, so it always matches what reaches the bank.

import { DateTime } from 'luxon'
import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe/stripeClient'
import { resolveTimezone } from '@/lib/timezone'
import { MobileError, type MobileContext } from './route'

/** More online payments than this in one month is shown as "at least". */
const MOST_CHARGES = 1000
const RECENT = 15

const usd = (list: Stripe.Balance.Available[] | Stripe.Balance.Pending[]) => list.filter(x => x.currency === 'usd').reduce((n, x) => n + x.amount, 0)
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id)

export async function getEarnings({ business, supabase }: MobileContext) {
    if (!business.completed_stripe_onboarding || !business.stripe_acc_id) throw new MobileError('Online payments aren’t set up yet.', 409, 'changed')
    const on = { stripeAccount: business.stripe_acc_id }
    const month = DateTime.now().setZone(resolveTimezone((business.account_settings as any)?.timezone)).startOf('month')

    const thisMonth = async () => {
        let cents = 0, count = 0
        for await (const c of stripe.charges.list({ created: { gte: Math.floor(month.toSeconds()) }, limit: 100 }, on)) {
            if (++count > MOST_CHARGES) return { cents, more: true }
            if (c.status === 'succeeded' && c.captured) cents += c.amount - c.amount_refunded
        }
        return { cents, more: false }
    }
    const [balance, earned, charges, payouts] = await Promise.all([
        stripe.balance.retrieve({}, on),
        thisMonth(),
        stripe.charges.list({ limit: RECENT * 2 }, on),
        stripe.payouts.list({ limit: 8, expand: ['data.destination'] }, on),
    ])

    const recent = charges.data.filter(c => c.status === 'succeeded').slice(0, RECENT)
    // Whose appointment each payment was for.
    const ids = recent.flatMap(c => [c.id, idOf(c.payment_intent)]).filter((x): x is string => !!x)
    const mine = (column: 'deposit_charge_id' | 'service_charge_id') => supabase.from('appointments')
        .select('id, client_metadata, service_data, deposit_charge_id, service_charge_id').eq('business', business.business_id).in(column, ids)
    const found = ids.length ? (await Promise.all([mine('deposit_charge_id'), mine('service_charge_id')])).flatMap(r => {
        if (r.error) throw new Error(r.error.message)
        return r.data
    }) : []

    const coming = payouts.data.filter(p => p.status === 'pending' || p.status === 'in_transit').sort((a, b) => a.arrival_date - b.arrival_date)[0]
    return {
        /** Can be paid out now. Below zero when refunds are more than what's there. */
        availableCents: usd(balance.available),
        /** Paid by clients, still clearing. */
        pendingCents: usd(balance.pending),
        monthCents: earned.cents,
        monthIsMore: earned.more,
        nextPayout: coming ? { date: payoutDay(coming), cents: coming.amount } : null,
        payments: recent.map(c => {
            const a = found.find(x => [x.deposit_charge_id, x.service_charge_id].some(id => id && (id === c.id || id === idOf(c.payment_intent))))
            const client = (a?.client_metadata ?? {}) as Record<string, any>
            const deposit = !!a && [c.id, idOf(c.payment_intent)].includes(a.deposit_charge_id ?? '')
            return {
                id: c.id,
                appointmentId: a?.id ?? null,
                name: [client.firstName, client.lastName].filter(Boolean).join(' ') || c.billing_details?.name || 'Payment',
                what: a ? `${(a.service_data as any)?.name ?? 'Appointment'}${deposit ? ', deposit' : ''}` : '',
                at: new Date(c.created * 1000).toISOString(),
                cents: c.amount,
                refundedCents: c.amount_refunded,
            }
        }),
        payouts: payouts.data.map(p => ({
            id: p.id,
            date: payoutDay(p),
            cents: p.amount,
            status: p.status as 'paid' | 'pending' | 'in_transit' | 'canceled' | 'failed',
            last4: p.destination && typeof p.destination === 'object' && 'last4' in p.destination ? p.destination.last4 ?? null : null,
        })),
    }
}

/** Stripe gives arrival days as midnight UTC. */
const payoutDay = (p: Stripe.Payout) => DateTime.fromSeconds(p.arrival_date, { zone: 'utc' }).toISODate()!
