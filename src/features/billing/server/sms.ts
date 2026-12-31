import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe/stripeClient'
import type { BillingInterval } from '../plans'
import { growthPriceId } from './trial'

// Subscription helpers. Texts used to be a paid add-on (a second item on the
// subscription); they're now part of Growth, so a subscription is just Growth.

/** The Growth item. */
export function growthItemOf(sub: Stripe.Subscription): Stripe.SubscriptionItem | undefined {
    return sub.items.data[0]
}

export function intervalOf(item: Stripe.SubscriptionItem): BillingInterval {
    return item.price.recurring?.interval === 'year' ? 'year' : 'month'
}

const LIVE = ['trialing', 'active', 'past_due']

export async function liveSubscription(customerId: string): Promise<Stripe.Subscription | undefined> {
    const subs = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 10 })
    return subs.data.find(s => LIVE.includes(s.status))
}

/** Items for moving a subscription to another interval. */
export function itemsForInterval(sub: Stripe.Subscription, interval: BillingInterval): Stripe.SubscriptionUpdateParams.Item[] {
    const growth = growthItemOf(sub)
    return growth ? [{ id: growth.id, price: growthPriceId(interval) }] : []
}
