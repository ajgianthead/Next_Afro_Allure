import { redirect } from 'next/navigation'
import { createClient } from "@/app/utils/supabase/server";
import { fetchBusinessUser, fetchUser } from "../actions";
import BookingSettingsClient, { type BookingSettingsSection } from "./bookingSettingsClient";
import { stripe } from "@/lib/stripe/stripeClient";
import { paymentConfigId } from "@/lib/stripe/paymentMethodChoices";


/** Everything the Booking Settings pages need (the active policy, payment methods, services). */
export async function BookingSettingsPage({ section }: { section?: BookingSettingsSection }) {
    const user = await fetchUser()
    if (!user) redirect('/login')
    const businessUser = await fetchBusinessUser(user.id)
    const supabase = await createClient()

    // Every save inserts a new policy row, so a business can have many: load
    // the active one (business_users.booking_policies), else the newest. This
    // used to be `.maybeSingle()` by business, which fails once there are two
    // rows — and the self-heal below then replaced the business's settings
    // with defaults.
    let data = null as any
    if (businessUser.booking_policies) {
        const { data: active } = await supabase
            .from('business_policies')
            .select('*')
            .eq('id', businessUser.booking_policies)
            .eq('business', businessUser.business_id)
            .maybeSingle()
        data = active
    }
    if (!data) {
        const { data: newest } = await supabase
            .from('business_policies')
            .select('*')
            .eq('business', businessUser.business_id)
            .order('created_at', { ascending: false })
            .limit(1)
        data = newest?.[0] ?? null
    }

    // Self-heal: create a default policy if one doesn't exist yet
    if (!data) {
        const { data: created } = await supabase
            .from('business_policies')
            .insert({
                business: businessUser.business_id,
                deposit: { enabled: false, settings: { type: 'percent', value: 20 } },
                late_fee: { enabled: false },
                no_show: { enabled: false, level: 'strict' },
            })
            .select()
            .single()
        data = created
        if (created) {
            await supabase
                .from('business_users')
                .update({ booking_policies: created.id })
                .eq('business_id', businessUser.business_id)
        }
    }

    // The page still opens (and saves) when Stripe can't be reached for this account.
    let paymentConfig;
    const configId = paymentConfigId(businessUser.payment_method_config_id)
    if (businessUser.completed_stripe_onboarding && configId) {
        try {
            paymentConfig = await stripe.paymentMethodConfigurations.retrieve(configId, { stripeAccount: businessUser.stripe_acc_id! })
        } catch (err) {
            console.error(`Could not load payment methods for business ${businessUser.business_id}:`, err)
        }
    }

    // For the Scheduling section's options and live preview.
    const [{ data: services }, { data: availabilities }] = await Promise.all([
        supabase.from('services').select('*').eq('business', businessUser.business_id),
        supabase.from('availabilities').select('id, availability_data').eq('business_id', businessUser.business_id),
    ])

    if (data) {
        return (
            <BookingSettingsClient
                schedulingData={{ services: (services ?? []) as any, availabilities: (availabilities ?? []) as any }}
                paymentConfig={{ ...paymentConfig }}
                policyData={data}
                businessUser={businessUser}
                section={section}
            />
        )
    }
}
