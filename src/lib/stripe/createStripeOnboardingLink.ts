import { stripe } from "./stripeClient"
import { appOrigin } from "../appOrigin"

export const createStripeOnboardingLink = async (stripeAccountId: string) => {
    const base = await appOrigin()
    const accountLink = await stripe.accountLinks.create({
        account: stripeAccountId,
        refresh_url: `${base}/onboarding/${stripeAccountId}`,
        return_url: `${base}/onboarding/${stripeAccountId}/return`,
        type: 'account_onboarding',
        collection_options: {
            fields: "eventually_due"
        }
    })
    return accountLink.url
}
