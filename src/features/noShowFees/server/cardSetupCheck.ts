import { createAdminClient } from '@/app/utils/supabase/admin'
import { stripe } from '@/lib/stripe/stripeClient'

/** Marks SetupIntents made by createCardSetupAction. */
export const CARD_SETUP_PURPOSE = 'CARD_ON_FILE'

/** The saved card from a completed SetupIntent, checked against the business. Throws a message for the client. */
export async function verifiedCardSetup(stripeAccount: string, businessId: string, setupIntentId: string | null | undefined) {
    if (!setupIntentId || !/^seti_[A-Za-z0-9]+$/.test(setupIntentId)) throw new Error('Please add a card to book.')
    let intent
    try {
        intent = await stripe.setupIntents.retrieve(setupIntentId, { stripeAccount })
    } catch {
        throw new Error('Please add your card again.')
    }
    const customer = typeof intent.customer === 'string' ? intent.customer : intent.customer?.id
    const paymentMethod = typeof intent.payment_method === 'string' ? intent.payment_method : intent.payment_method?.id
    if (intent.status !== 'succeeded' || intent.metadata?.purpose !== CARD_SETUP_PURPOSE || intent.metadata?.businessId !== businessId || !customer || !paymentMethod) {
        throw new Error('Please add your card again.')
    }
    const admin = createAdminClient()
    const { count } = await admin.from('appointments').select('id', { count: 'exact', head: true }).eq('card_on_file->>setup_intent', setupIntentId)
    if (count) throw new Error('Please add your card again.')
    return { customer, payment_method: paymentMethod, setup_intent: setupIntentId }
}
