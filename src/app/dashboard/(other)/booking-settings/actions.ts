'use server'

import { parseProcessingFee, processingFeeProblem } from '@/features/deals/processingFee'
import { createClient } from "@/app/utils/supabase/server";
import { BookingSettings, PaymentConfig } from "./bookingSettingsClient";
import { stripe } from "@/lib/stripe/stripeClient";
import { registerPaymentMethodDomains } from "@/lib/stripe/paymentMethodDomains";
import { effectivePlanType, type PlanType } from "@/lib/beta";
import { NO_SHOW_FEE_OFF, parseNoShowFee } from "@/features/noShowFees/noShowFee";
import { parseLateFee } from "@/features/lateFees/lateFee";
import { parseBookingWindow } from '@/features/automatedBooking/bookingWindow'
import { parseRefundPolicy, refundPolicySaveProblem } from '@/features/refunds/policy'
import { parseAgreementSettings } from '@/features/agreements/agreements'
import { parseScheduling, schedulingProblem } from '@/features/availability/scheduling'
import { onlyExistingColumns } from '@/lib/db/columns'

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
        .select('completed_stripe_onboarding, stripe_acc_id, url_name, plan_type, account_settings')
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

    // Refund policy and agreements. Growth options are checked here too; a
    // policy already saved with them keeps working unchanged on Starter.
    const growth = effectivePlanType(bizData?.plan_type as PlanType | null) === 'GROWTH'
    const { data: current } = await supabase
        .from('business_users').select('booking_policies').eq('business_id', businessId).maybeSingle()
    const { data: currentPolicy } = current?.booking_policies
        ? await supabase.from('business_policies').select('*').eq('id', current.booking_policies).maybeSingle()
        : { data: null }
    const refundPolicy = parseRefundPolicy(bookingSettings.refundPolicy)
    const refundProblem = refundPolicySaveProblem(refundPolicy, parseRefundPolicy(currentPolicy?.refund_policy), growth)
    if (refundProblem) return { error: refundProblem }
    // Scheduling: Growth options already saved stay on Starter while unchanged.
    const scheduling = parseScheduling(bookingSettings.scheduling)
    const schedulingIssue = schedulingProblem(scheduling, currentPolicy?.scheduling ? parseScheduling(currentPolicy.scheduling) : null, growth)
    if (schedulingIssue) return { error: schedulingIssue }
    if (bookingSettings.processingFee !== undefined) {
        const feeIssue = processingFeeProblem(parseProcessingFee(bookingSettings.processingFee))
        if (feeIssue) return { error: feeIssue }
    }
    const agreements = parseAgreementSettings(bookingSettings.agreements)
    if (bookingSettings.agreements?.waiver?.enabled && !agreements.waiver.enabled) return { error: 'Add your waiver text, or turn the waiver off.' }

    // A no-show fee needs a saved card: with the deposit, or on its own on Growth
    // (kept on Starter if it was already on without a deposit).
    const noShowFee = parseNoShowFee(bookingSettings.noShowFee)
    const keptNoShow = JSON.stringify(noShowFee) === JSON.stringify(parseNoShowFee(currentPolicy?.no_show_fee))
    const noShowAllowed = bookingSettings.deposit?.enabled || growth || keptNoShow

    const { data: policyData, error: policyError } = await supabase
        .from('business_policies')
        .insert(await onlyExistingColumns('business_policies', {
            business: businessId,
            deposit: bookingSettings.deposit,
            late_fee: { ...parseLateFee(bookingSettings.lateFee) },
            no_show: bookingSettings.noShowPolicy,
            // Only once the column exists (the settings page sends it then).
            ...(bookingSettings.noShowFee !== undefined
                ? { no_show_fee: { ...(noShowAllowed ? noShowFee : NO_SHOW_FEE_OFF) } }
                : {}),
            // With a refund policy, cancelling is never blocked (the policy decides
            // the money) and its reschedule rules fill the reschedule limits.
            cancel_day_limit: refundPolicy ? 0 : bookingSettings.cancelDayLimit,
            important_info: bookingSettings.importantInfo,
            read_before_booking: bookingSettings.readBeforeBooking,
            reschedule_day_limit: refundPolicy ? Math.ceil(refundPolicy.reschedules.minHours / 24) : bookingSettings.rescheduleDayLimit,
            reschedule_limit: refundPolicy ? refundPolicy.reschedules.max : bookingSettings.rescheduleLimit,
            refund_policy: refundPolicy as any,
            agreements: agreements as any,
            scheduling: scheduling as any,
            book_ahead_value: bookingSettings.bookAheadValue,
            // Each save is a new policy row, so the window is written every time.
            booking_window: parseBookingWindow(bookingSettings.bookingWindow) as any,
            // Kept as it was when the page didn't send it (column missing when loaded).
            // Approving bookings yourself only works without a deposit.
            manual_approval: !bookingSettings.deposit?.enabled && (bookingSettings.manualApproval ?? (currentPolicy as any)?.manual_approval) === true,
            processing_fee: (bookingSettings.processingFee !== undefined ? parseProcessingFee(bookingSettings.processingFee) : (currentPolicy as any)?.processing_fee ?? null) as any,
        } as Record<string, any>, ['refund_policy', 'agreements', 'scheduling', 'booking_window', 'no_show_fee', 'processing_fee', 'manual_approval']) as any)
        .select('id')

    if (policyError) return policyError

    const { data, error } = await supabase
        .from('business_users')
        .update({
            booking_policies: policyData[0].id,
            // On the business, not the policy, so it also covers appointments already booked.
            // Left alone until Monetization is set up (the page can't change it then).
            ...(bizData?.completed_stripe_onboarding && typeof bookingSettings.endOfAppointmentPay === 'boolean'
                ? { account_settings: { ...((bizData.account_settings ?? {}) as Record<string, any>), end_of_appointment_pay: bookingSettings.endOfAppointmentPay } }
                : {}),
        })
        .eq('business_id', businessId)
        .select('booking_policies')

    if (error) return error
    return data
}
