import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe/stripeClient'
import { calculateApplicationFee } from '@/lib/fees'
import type { FeeTier } from '@/lib/fees'
import { feeFromPaymentMetadata } from '../noShowFee'

export interface SavedCard {
    customer: string
    paymentMethod: string
    /** No-show fee agreed at booking (cents), 0 if none. */
    noShowFeeCents: number
}

/**
 * The card a client saved at booking: with their deposit
 * (setup_future_usage) or on its own without a deposit (appointments.card_on_file).
 */
export async function savedCardFor(appt: { deposit_charge_id?: string | null; card_on_file?: unknown }, stripeAccount: string): Promise<SavedCard | null> {
    if (appt.deposit_charge_id) {
        let deposit: Stripe.PaymentIntent | null = null
        try {
            deposit = await stripe.paymentIntents.retrieve(appt.deposit_charge_id, { stripeAccount })
        } catch {
            deposit = null
        }
        if (deposit?.status === 'succeeded' && deposit.setup_future_usage === 'off_session') {
            const customer = typeof deposit.customer === 'string' ? deposit.customer : deposit.customer?.id
            const paymentMethod = typeof deposit.payment_method === 'string' ? deposit.payment_method : deposit.payment_method?.id
            if (customer && paymentMethod) return { customer, paymentMethod, noShowFeeCents: feeFromPaymentMetadata(deposit.metadata) }
        }
    }
    const c = appt.card_on_file as { customer?: string; payment_method?: string; no_show_fee_cents?: number } | null
    if (c?.customer && c.payment_method) {
        const fee = Number(c.no_show_fee_cents ?? 0)
        return { customer: c.customer, paymentMethod: c.payment_method, noShowFeeCents: Number.isInteger(fee) && fee >= 50 ? fee : 0 }
    }
    return null
}

/** Charges a saved card off-session. Throws a message the business can read. */
export async function chargeSavedCard(opts: {
    stripeAccount: string
    card: SavedCard
    cents: number
    tier: FeeTier
    description: string
    receiptEmail?: string
    metadata: Record<string, string>
    idempotencyKey: string
}): Promise<Stripe.PaymentIntent> {
    try {
        const charge = await stripe.paymentIntents.create({
            amount: opts.cents,
            currency: 'usd',
            customer: opts.card.customer,
            payment_method: opts.card.paymentMethod,
            off_session: true,
            confirm: true,
            receipt_email: opts.receiptEmail || undefined,
            description: opts.description,
            application_fee_amount: calculateApplicationFee(opts.cents, opts.tier),
            metadata: opts.metadata,
        }, { stripeAccount: opts.stripeAccount, idempotencyKey: opts.idempotencyKey })
        if (charge.status !== 'succeeded') throw new Error('The payment needs the client to confirm it, so it could not be charged.')
        return charge
    } catch (err: any) {
        throw new Error(err?.code === 'authentication_required'
            ? "The client's bank needs them to approve this charge, so it couldn't be taken automatically."
            : err?.raw?.message ?? err?.message ?? 'The charge failed.')
    }
}
