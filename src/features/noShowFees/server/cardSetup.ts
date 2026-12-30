'use server'

// A card saved at booking without a deposit (Growth): when the policy has a
// no-show or late cancellation fee and the booking takes no deposit, the
// client saves a card with a Stripe SetupIntent on the business's account.
// Nothing is charged now; the booking action checks the SetupIntent and keeps
// it on the appointment (appointments.card_on_file).

import { createAdminClient } from '@/app/utils/supabase/admin'
import { stripe } from '@/lib/stripe/stripeClient'
import { guardPublicAction } from '@/lib/abuse/guard'
import { findOrCreateCustomer } from './cardOnFile'
import { CARD_SETUP_PURPOSE } from './cardSetupCheck'

export async function createCardSetupAction(input: { businessId: string; email: string; name: string }): Promise<{ ok: true; clientSecret: string; setupIntentId: string } | { ok: false; error: string }> {
    const email = String(input.email ?? '').trim().slice(0, 254)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Please enter a valid email first.' }
    // Rate limits only (no Turnstile widget here); Stripe runs its own bot check when the card is entered.
    const blocked = await guardPublicAction('card-setup', {
        skipTurnstile: true,
        perIp: { max: 10, window: '10 m' },
        perKey: { key: String(input.businessId), max: 60, window: '1 h' },
    })
    if (blocked) return { ok: false, error: blocked }

    const admin = createAdminClient()
    const { data: biz } = await admin.from('business_users')
        .select('stripe_acc_id, completed_stripe_onboarding')
        .eq('business_id', input.businessId).maybeSingle()
    if (!biz?.stripe_acc_id || !biz.completed_stripe_onboarding) return { ok: false, error: 'This business can’t take cards yet.' }

    try {
        const customer = await findOrCreateCustomer(biz.stripe_acc_id, email, input.name)
        const intent = await stripe.setupIntents.create({
            customer,
            usage: 'off_session',
            payment_method_types: ['card'],
            metadata: { purpose: CARD_SETUP_PURPOSE, businessId: input.businessId },
        }, { stripeAccount: biz.stripe_acc_id })
        return { ok: true, clientSecret: intent.client_secret!, setupIntentId: intent.id }
    } catch (err: any) {
        console.error('createCardSetupAction:', err?.message)
        return { ok: false, error: 'We couldn’t start saving your card. Please try again.' }
    }
}
