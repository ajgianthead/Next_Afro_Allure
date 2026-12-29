'use server'

import { createClient } from "@/app/utils/supabase/server";
import { BookingSettings, PaymentConfig } from "./bookingSettingsClient";
import { stripe } from "@/lib/stripe/stripeClient";
import { registerPaymentMethodDomains } from "@/lib/stripe/paymentMethodDomains";
import { effectivePlanType, type PlanType } from "@/lib/beta";
import { NO_SHOW_FEE_OFF, parseNoShowFee } from "@/features/noShowFees/noShowFee";
import { parseLateFee } from "@/features/lateFees/lateFee";
import { parseBookingWindow } from '@/features/automatedBooking/bookingWindow'

export const handleBookingSettings = async (
    bookingSettings: any,
    businessId: string,
    paymentConfigId: string,
    paymentConfig: PaymentConfig,
    ogPaymentConfig: any
) => {
    const supabase = await createClient()

    const oldPayConfig = JSON.stringify({
        google_pay: { display_preference: { preference: ogPaymentConfig.google_pay?.display_preference.preference } },
        apple_pay: { display_preference: { preference: ogPaymentConfig.apple_pay?.display_preference.preference } },
        amazon_pay: { display_preference: { preference: ogPaymentConfig.amazon_pay?.display_preference.preference } },
        cashapp: { display_preference: { preference: ogPaymentConfig.cashapp?.display_preference.preference } },
    })

    const { data: bizData } = await supabase
        .from('business_users')
        .select('completed_stripe_onboarding, stripe_acc_id, url_name, plan_type')
        .eq('business_id', businessId)
        .maybeSingle()

    if (!bizData?.completed_stripe_onboarding && bookingSettings.deposit.enabled) {
        return false
    }

    // Apple Pay, Google Pay, Cash App Pay and Amazon Pay are Growth features
    // (locked in the page on Starter); the server enforces it too.
    if (effectivePlanType(bizData?.plan_type as PlanType | null) === 'STARTER') {
        const off = { display_preference: { preference: 'off' as const } }
        paymentConfig = { ...paymentConfig, apple_pay: off, google_pay: off, cashapp: off, amazon_pay: off }
    }

    // Only call Stripe API when the payment config actually changed
    if (JSON.stringify(paymentConfig) !== oldPayConfig) {
        await stripe.paymentMethodConfigurations.update(
            paymentConfigId,
            {
                google_pay: { display_preference: { preference: paymentConfig.google_pay.display_preference.preference } },
                apple_pay: { display_preference: { preference: paymentConfig.apple_pay.display_preference.preference } },
                amazon_pay: { display_preference: { preference: paymentConfig.amazon_pay.display_preference.preference } },
                cashapp: { display_preference: { preference: paymentConfig.cashapp.display_preference.preference } },
            },
            { stripeAccount: bizData?.stripe_acc_id! }
        )
    }
    // Apple Pay / Google Pay only show on addresses registered on the
    // business's Stripe account. Checked on every save, so businesses set up
    // before registration existed get theirs too (already-registered ones are skipped).
    const walletOn = [paymentConfig.apple_pay, paymentConfig.google_pay].some(m => m?.display_preference.preference === 'on')
    if (walletOn && bizData?.completed_stripe_onboarding) await registerPaymentMethodDomains(bizData.stripe_acc_id, bizData.url_name)

    const { data: policyData, error: policyError } = await supabase
        .from('business_policies')
        .insert({
            business: businessId,
            deposit: bookingSettings.deposit,
            late_fee: { ...parseLateFee(bookingSettings.lateFee) },
            no_show: bookingSettings.noShowPolicy,
            // Only once the column exists (the settings page sends it then).
            ...(bookingSettings.noShowFee !== undefined
                ? { no_show_fee: { ...(bookingSettings.deposit?.enabled ? parseNoShowFee(bookingSettings.noShowFee) : NO_SHOW_FEE_OFF) } }
                : {}),
            cancel_day_limit: bookingSettings.cancelDayLimit,
            important_info: bookingSettings.importantInfo,
            read_before_booking: bookingSettings.readBeforeBooking,
            reschedule_day_limit: bookingSettings.rescheduleDayLimit,
            reschedule_limit: bookingSettings.rescheduleLimit,
            book_ahead_value: bookingSettings.bookAheadValue,
            // Each save is a new policy row, so the window is written every time.
            booking_window: parseBookingWindow(bookingSettings.bookingWindow) as any,
        })
        .select('id')

    if (policyError) return policyError

    const { data, error } = await supabase
        .from('business_users')
        .update({ booking_policies: policyData[0].id })
        .eq('business_id', businessId)
        .select('booking_policies')

    if (error) return error
    return data
}
