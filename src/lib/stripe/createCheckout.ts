'use server'

import { createAdminClient } from '@/app/utils/supabase/admin'
import { BusinessUser } from "../businessUser/BusinessUser"
import { Appointment } from "../../features/manualBooking/server/models/Appointment"
import { stripe } from "./stripeClient"
import Stripe from "stripe"
import { AppointmentType, CheckoutType } from "../../features/shared/appointments/types"
import { getBookingSession, updateBookingSession } from "@/features/automatedBooking/server/domain"
import { DateTime } from "luxon"
import { calculateApplicationFee } from "@/lib/fees"
import { getFeeTier } from "@/lib/businessPlan"
import { quoteFromDb } from "@/features/services/server/quote"
import { remainingBalance, type StyleSelection } from "@/features/services/pricing"
import { priceOnlineBooking } from "@/features/deals/server/apply"
import { canPayBalance, endPayEnabled } from "@/features/stripe/balance"
import { balanceIntentAmount, TIP_METADATA_KEY } from "@/features/stripe/tips"
import { cardOnFileFor, cardOnFileParams, cardOnFileUpdate } from "@/features/noShowFees/server/cardOnFile"
import { bookingTerms } from "@/features/agreements/agreements"

/**
 * Creates (or reuses) the PaymentIntent for a deposit or end-of-appointment
 * payment. The amount is always computed here from the database — the
 * `price` argument from the browser is ignored (kept for call compatibility).
 * Online booking deposits need `booking` so the server can price the chosen
 * service, options and add-ons.
 */
export const createCheckout = async (
    checkoutType: CheckoutType,
    appointmentType: AppointmentType,
    _price: number,
    businessId: string,
    appointmentId?: string,
    sessionId?: string,
    booking?: { serviceId: string; addonIds: string[]; style?: StyleSelection | null; start?: string | null }
): Promise<Stripe.PaymentIntent> => {
    try {
        const supabase = createAdminClient()
        const business = await BusinessUser.fetch(supabase, businessId)

        // Without this, a business can publish and accept bookings before
        // Stripe Connect is actually finished, and the client only finds out
        // when the PaymentIntent create call below fails with an opaque
        // Stripe error.
        if (!business.completedStripeOnboarding) {
            throw new Error('This business hasn\'t finished setting up payments yet. Please check back soon or contact them directly.')
        }

        // Fee tier from the database right now (Free 3.9% + 30¢, Pro at-cost processing).
        const tier = await getFeeTier(supabase, businessId)

        // ── Automated booking: session-only path ──────────────────────────────
        if (sessionId && !appointmentId) {
            const session = await getBookingSession(sessionId)
            if (!session) throw new Error('Booking session not found')
            // The business (its Stripe account and fee tier) must be the session's own.
            if (session.businessId !== businessId) throw new Error('Booking session not found')

            const clientEmail = (session.clientInfo as any)?.email as string | undefined

            if (!booking?.serviceId) throw new Error('Missing booking details')
            const { quote, service } = await quoteFromDb(supabase, {
                businessId,
                serviceId: booking.serviceId,
                addonIds: booking.addonIds,
                selection: booking.style,
            })
            // Same policy bookAppointment uses, so the two always agree.
            const { data: bizRow } = await supabase.from('business_users').select('booking_policies').eq('business_id', businessId).single()
            const { data: activePolicy } = await supabase.from('business_policies').select('*').eq('id', bizRow?.booking_policies ?? '').maybeSingle()
            // After the deal anyone gets (src/features/deals), exactly as bookAppointment works it out.
            const start = booking.start && DateTime.fromISO(booking.start).isValid ? booking.start : DateTime.now().toISO()!
            const price = (await priceOnlineBooking(supabase, { businessId, service, quote, start, policyRow: activePolicy as any })).open.depositCents
            if (price < 50) throw new Error("This booking doesn't need a deposit.")

            // No-show fee: save the card with the deposit and record the agreed fee.
            const clientInfo = (session.clientInfo ?? {}) as any
            const card = await cardOnFileFor({
                stripeAccount: business.stripeAccountId,
                noShowFee: (activePolicy as any)?.no_show_fee,
                totalCents: quote.totalCents,
                email: clientEmail,
                name: `${clientInfo.firstName ?? ''} ${clientInfo.lastName ?? ''}`,
                saveCard: bookingTerms(activePolicy as any, { businessName: '', totalCents: quote.totalCents, depositCents: price }).cardSaved,
            })

            // Reuse this session's PaymentIntent (idempotency). If the client
            // went back and changed their size/length/add-ons, bring its amount
            // in line with the new deposit while it's still unpaid.
            if (session.paymentIntentId) {
                const existing = await stripe.paymentIntents.retrieve(
                    session.paymentIntentId,
                    { stripeAccount: business.stripeAccountId }
                )
                if (existing.status !== 'canceled') {
                    const unpaid = ['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(existing.status)
                    const cardUpdate = cardOnFileUpdate(existing, card)
                    if ((existing.amount === price && !cardUpdate) || !unpaid) return existing
                    return await stripe.paymentIntents.update(
                        existing.id,
                        { ...cardUpdate, amount: price, application_fee_amount: calculateApplicationFee(price, tier) },
                        { stripeAccount: business.stripeAccountId }
                    )
                }
            }

            const paymentIntent = await stripe.paymentIntents.create({
                amount: price,
                currency: 'usd',
                receipt_email: clientEmail,
                ...cardOnFileParams(card),
                metadata: {
                    checkoutType,
                    bookingSessionId: sessionId,
                    businessId,
                    appointmentType,
                    purpose: checkoutType === CheckoutType.EOA ? 'EOA' : 'DEPOSIT',
                    ...cardOnFileParams(card).metadata,
                },
                payment_method_configuration: business.paymentMethodConfigId,
                application_fee_amount: calculateApplicationFee(price, tier),
            }, {
                stripeAccount: business.stripeAccountId,
            })

            await updateBookingSession({
                ...session,
                paymentIntentId: paymentIntent.id,
                amountDue: paymentIntent.amount,
                status: 'payment_pending',
                updatedAt: DateTime.now().toISO()!,
            })

            return paymentIntent
        }

        // ── Appointment-based path ─────────────────────────────────────────────
        if (!appointmentId) throw new Error('Either appointmentId or sessionId must be provided')

        const appointment = await Appointment.fetchById(supabase, appointmentId)
        if (!appointment || Array.isArray(appointment)) throw new Error('Appointment not found')
        if (appointment.businessId !== businessId) throw new Error('Appointment not found')

        if (checkoutType === CheckoutType.DEPOSIT) {
            const { data: row, error } = await supabase
                .from('appointments')
                .select('deposit_charge_id')
                .eq('id', appointment.id)
                .single()
            if (error) throw new Error(error.message)

            // No-show fee from the business's current policy, fixed onto the payment.
            const { data: bizRow } = await supabase.from('business_users').select('booking_policies').eq('business_id', businessId).single()
            const { data: activePolicy } = await supabase.from('business_policies').select('*').eq('id', bizRow?.booking_policies ?? '').maybeSingle()
            const card = await cardOnFileFor({
                stripeAccount: business.stripeAccountId,
                noShowFee: (activePolicy as any)?.no_show_fee,
                totalCents: Math.round(Number(appointment.amountDue ?? 0)),
                email: appointment.clientMetadata.email,
                name: `${appointment.clientMetadata.firstName ?? ''} ${appointment.clientMetadata.lastName ?? ''}`,
            })

            if (row.deposit_charge_id?.length) {
                const existing = await stripe.paymentIntents.retrieve(
                    row.deposit_charge_id,
                    { stripeAccount: business.stripeAccountId }
                )
                if (existing.status !== 'canceled') {
                    const cardUpdate = cardOnFileUpdate(existing, card)
                    if (!cardUpdate) return existing
                    return await stripe.paymentIntents.update(existing.id, cardUpdate, { stripeAccount: business.stripeAccountId })
                }
            }

            if (appointment.paidDeposit) throw new Error('This deposit has already been paid.')

            // The deposit was set when the appointment was created.
            const price = Math.round(appointment.depositPrice ?? 0)
            if (price < 50) throw new Error("This appointment doesn't need a deposit.")

            const paymentIntent = await stripe.paymentIntents.create({
                amount: price,
                currency: 'usd',
                receipt_email: appointment.clientMetadata.email,
                ...cardOnFileParams(card),
                metadata: {
                    checkoutType,
                    appointment_id: appointment.id,
                    businessId,
                    appointmentType,
                    purpose: 'DEPOSIT',
                    ...cardOnFileParams(card).metadata,
                },
                payment_method_configuration: business.paymentMethodConfigId,
                application_fee_amount: calculateApplicationFee(price, tier),
            }, {
                stripeAccount: business.stripeAccountId,
            })

            const { error: updateError } = await supabase
                .from('appointments')
                .update({ deposit_charge_id: paymentIntent.id })
                .eq('id', appointment.id)
            if (updateError) throw new Error(updateError.message)

            return paymentIntent
        }

        if (checkoutType === CheckoutType.EOA) {
            if (!endPayEnabled(business.accountSettings)) throw new Error('This business isn’t taking online payments for appointments. Please pay them directly.')
            const { data: row, error } = await supabase
                .from('appointments')
                .select('service_charge_id')
                .eq('id', appointment.id)
                .single()
            if (error) throw new Error(error.message)

            const balanceRow = {
                status: appointment.status,
                service_paid: appointment.servicePaid,
                amount_due: appointment.amountDue,
                deposit_price: appointment.depositPrice,
                paid_deposit: appointment.paidDeposit,
                substraction: appointment.subtraction,
            }
            const price = remainingBalance(balanceRow)

            if (row.service_charge_id?.length) {
                const existing = await stripe.paymentIntents.retrieve(
                    row.service_charge_id,
                    { stripeAccount: business.stripeAccountId }
                )
                // The balance can change after the link was made (a late fee
                // or reward) — keep an unpaid payment in step with it,
                // keeping any tip the client already chose.
                const next = canPayBalance(balanceRow) ? balanceIntentAmount(existing, price) : null
                if (next) {
                    return await stripe.paymentIntents.update(
                        existing.id,
                        { amount: next.amount, application_fee_amount: calculateApplicationFee(next.amount, tier, next.tipCents) },
                        { stripeAccount: business.stripeAccountId }
                    )
                }
                if (existing.status !== 'canceled') return existing
            }

            if (!canPayBalance(balanceRow)) throw new Error('Nothing is left to pay for this appointment.')

            const paymentIntent = await stripe.paymentIntents.create({
                amount: price,
                currency: 'usd',
                receipt_email: appointment.clientMetadata.email,
                metadata: {
                    checkoutType,
                    appointment_id: appointment.id,
                    businessId,
                    appointmentType,
                    purpose: 'EOA',
                    [TIP_METADATA_KEY]: '0',
                },
                payment_method_configuration: business.paymentMethodConfigId,
                application_fee_amount: calculateApplicationFee(price, tier),
            }, {
                stripeAccount: business.stripeAccountId,
            })

            const { error: updateError } = await supabase
                .from('appointments')
                .update({ service_charge_id: paymentIntent.id })
                .eq('id', appointment.id)
            if (updateError) throw new Error(updateError.message)

            return paymentIntent
        }

        throw new Error('Invalid checkoutType')
    } catch (error: any) {
        throw new Error(error.message)
    }
}
