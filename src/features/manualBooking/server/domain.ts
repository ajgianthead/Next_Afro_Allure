import { loadPricingSetup } from "@/features/deals/server/load"
import { emailIntroFor, messageValues, smsTextFor } from '@/features/messages/load'
import { processingFeeCents } from "@/features/deals/processingFee"
import { hasColumn } from "@/lib/db/columns"
import { createClient } from "@/app/utils/supabase/server"
import { settleCancellation, type CancellationRecord } from '@/features/refunds/server/cancellation'
import { Resend } from "resend"
import { DateTime } from "luxon"
import { Appointment } from "./models/Appointment"
import { Service } from "@/lib/service/Service"
import { BusinessPolicy } from "@/lib/businessPolicy/BusinessPolicy"
import { BusinessUser } from "@/lib/businessUser/BusinessUser"
import { stripe } from "@/lib/stripe/stripeClient"
import { AppointmentEvent, CreateAppointmentPayload } from "../types"
import { quoteFromDb } from "@/features/services/server/quote"
import { calculateDeposit, QuoteError } from "@/features/services/pricing"
import { AppointmentReminders } from "@/features/shared/appointments/AppointmentReminders"
import { runConfirmationSideEffects, scheduleAndStoreReminders } from "@/features/shared/appointments/confirmation"
import { AppointmentEmails, formatBusinessAddress } from "@/lib/appointmentEmails/AppointmentEmails"
import { isValidTimezone } from "@/lib/timezone"
import { after } from "next/server"
import { notifyWaitlistOfOpening } from "@/features/waitlist/server/notify"
import { canPayBalance, canShowPaymentQr, endPayEnabled } from "@/features/stripe/balance"
import { remainingBalance } from "@/features/services/pricing"
import { createAdminClient } from "@/app/utils/supabase/admin"
import { upsertBusinessClientAsAdmin } from "@/features/shared/clients/upsertBusinessClient"
import { clientConsentedToSms, sendSms } from "@/lib/sms/send"
import { payLink, smsTemplates } from "@/lib/sms/templates"
import { SITE_URL } from "@/lib/siteUrl"
import { expireUnpaidDepositTask } from "trigger/expireDeposit"
import { DEPOSIT_WINDOW_HOURS, PAYING } from "./expireDeposit"
import { canMarkDepositPaid, depositAmountProblem, depositPaidPatch } from "../deposit"
import { businessEmail } from '@/lib/email/brand'

// Small grace window so a time picked "right now" isn't rejected by clock skew.
const PAST_GRACE_MINUTES = 2

/** The signed-in user's business row. Every dashboard action is scoped to it. */
async function requireOwnBusiness(supabase: Awaited<ReturnType<typeof createClient>>) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Unauthorized')
    const { data: business } = await supabase
        .from('business_users')
        .select('business_id, account_settings, completed_stripe_onboarding')
        .eq('user_id', user.id)
        .single()
    if (!business) throw new Error('Unauthorized')
    return business
}

function assertBookableTimes(startISO: string, endISO: string) {
    const start = DateTime.fromISO(startISO)
    const end = DateTime.fromISO(endISO)
    if (!start.isValid || !end.isValid) throw new Error('Please enter a valid start and end time.')
    if (end < start) throw new Error('End time can’t be before the start time.')
    if (start < DateTime.now().minus({ minutes: PAST_GRACE_MINUTES })) {
        throw new Error('That start time has already passed. Pick a later time.')
    }
}

async function assertNoConflict(
    supabase: Awaited<ReturnType<typeof createClient>>,
    businessId: string,
    startISO: string,
    endISO: string,
    ignoreId?: string
) {
    let query = supabase
        .from('appointments')
        .select('id')
        .eq('business', businessId)
        .in('status', ['CONFIRMED', 'PENDING'])
        .lt('start', endISO)
        .gt('end', startISO)
    if (ignoreId) query = query.neq('id', ignoreId)
    const { data: conflicts, error } = await query
    if (error) throw new Error(error.message)
    if (conflicts && conflicts.length > 0) throw new Error('This time slot conflicts with an existing appointment.')
}

/** Remembers the business's timezone (used to show correct times in emails) the first time we see it. */
async function rememberTimezone(
    supabase: Awaited<ReturnType<typeof createClient>>,
    business: { business_id: string; account_settings: any },
    timezone?: string
) {
    if (!isValidTimezone(timezone) || business.account_settings?.timezone) return
    await supabase
        .from('business_users')
        .update({ account_settings: { ...(business.account_settings ?? {}), timezone } })
        .eq('business_id', business.business_id)
}

export const rescheduleAppointment = async (data: {
    appointmentId: string
    startISO: string
    endISO: string
}): Promise<{ id: string; start: string; end: string }> => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    const resend = new Resend(process.env.RESEND_API_KEY)
    assertBookableTimes(data.startISO, data.endISO)

    const appointment = await Appointment.fetchById(supabase, data.appointmentId)
    if (Array.isArray(appointment)) throw new Error('Appointment not found')
    if (appointment.businessId !== ownBusiness.business_id) throw new Error('Unauthorized')
    if (appointment.status === 'PENDING' && appointment.approvalExpiresAt && !appointment.approvalOutcome) throw new Error('Accept this booking request before moving it.')

    const startISO = DateTime.fromISO(data.startISO).toUTC().toISO()!
    const endISO = DateTime.fromISO(data.endISO).toUTC().toISO()!
    await assertNoConflict(supabase, appointment.businessId, startISO, endISO, appointment.id)

    // Fetch job ids before rescheduling (not stored in the Appointment model)
    const { data: apptMeta } = await supabase
        .from('appointments')
        .select('reminder_ids, payment_link_id')
        .eq('id', appointment.id)
        .single()

    const rescheduled = await appointment.reschedule(supabase, { start: startISO, end: endISO })
    if (Array.isArray(rescheduled)) throw new Error('Failed to reschedule appointment')

    try {
        await rescheduled.sendBusinessRescheduleEmail(resend, supabase)
        await rescheduled.sendClientRescheduleEmail(resend, supabase)
    } catch (emailErr) {
        console.error('Failed to send reschedule emails:', emailErr)
    }

    // Replace the old time's jobs with ones for the new time — non-critical.
    // Only confirmed appointments have jobs; pending ones get them on confirm.
    await AppointmentReminders.cancelAll(apptMeta?.reminder_ids, apptMeta?.payment_link_id)
    if (rescheduled.status === 'CONFIRMED') {
        try {
            const business = await BusinessUser.fetch(supabase, rescheduled.businessId)
            await scheduleAndStoreReminders(supabase, {
                id: rescheduled.id,
                start: rescheduled.start,
                end: rescheduled.end,
                serviceName: rescheduled.serviceData.name,
                clientMetadata: rescheduled.clientMetadata,
            }, {
                id: business.id,
                name: business.name,
                email: business.email,
                accountSettings: business.accountSettings,
                completedStripeOnboarding: business.completedStripeOnboarding,
            })
        } catch (err) {
            console.error('Failed to manage reminders after manual reschedule:', err)
        }
    }

    // Plain object — class instances can't cross the server-action boundary.
    return { id: rescheduled.id, start: rescheduled.start, end: rescheduled.end }
}

export const confirmAppointment = async (appointmentId: string, depositChargeId: string): Promise<{ id: string; status: string }> => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    const appointment = await Appointment.fetchById(supabase, appointmentId)
    if (Array.isArray(appointment)) throw new Error('Appointment not found')
    if (appointment.businessId !== ownBusiness.business_id) throw new Error('Unauthorized')
    if (appointment.status !== 'PENDING') throw new Error('Only pending appointments can be confirmed')
    if (appointment.approvalExpiresAt) throw new Error('This is a booking request. Accept or decline it instead.')

    const business = await BusinessUser.fetch(supabase, appointment.businessId)

    if (!appointment.requireDeposit) {
        await appointment.changeStatus(supabase, 'CONFIRMED')
    } else {
        const paymentData = await stripe.paymentIntents.retrieve(depositChargeId, {
            stripeAccount: business.stripeAccountId
        })
        await appointment.confirmAppointment(supabase, paymentData.amount)
    }

    await runConfirmationSideEffects({
        id: appointment.id,
        start: appointment.start,
        end: appointment.end,
        serviceName: appointment.serviceData.name,
        clientMetadata: appointment.clientMetadata,
    }, {
        id: business.id,
        name: business.name,
        email: business.email,
        accountSettings: business.accountSettings,
        completedStripeOnboarding: business.completedStripeOnboarding,
    })

    return { id: appointment.id, status: 'CONFIRMED' }
}

/** Stops a payment the client hasn't finished, so they can't pay something twice. Throws while one is going through. */
async function closeUnpaidPayment(paymentIntentId: string | null, stripeAccount: string | null) {
    if (!paymentIntentId || !stripeAccount) return
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId, { stripeAccount }).catch(err => {
        if (err?.code === 'resource_missing') return null
        throw err
    })
    if (!pi || pi.status === 'canceled') return
    if (PAYING.has(pi.status)) throw new Error('Your client is paying online right now. Wait a minute, then refresh.')
    await stripe.paymentIntents.cancel(pi.id, { stripeAccount })
}

export interface DepositMarked { status: string; amountDue: number; paidAmount: number; depositPrice: number }

/** Records a deposit the client paid the business directly. Works without Monetization. */
export const markDepositPaid = async (appointmentId: string, amountCents: number): Promise<DepositMarked> => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    const { data: appt } = await supabase.from('appointments').select('*')
        .eq('id', appointmentId).eq('business', ownBusiness.business_id).maybeSingle()
    if (!appt) throw new Error('Appointment not found')
    if (appt.paid_deposit) throw new Error('This deposit is already marked as paid.')
    if (!canMarkDepositPaid(appt)) throw new Error('A deposit can’t be added to this appointment right now.')
    const problem = depositAmountProblem(appt, amountCents)
    if (problem) throw new Error(problem)

    const business = await BusinessUser.fetch(supabase, ownBusiness.business_id)
    // The deposit link, and a balance page that may be open at the old amount (it makes a new payment when reloaded).
    await closeUnpaidPayment(appt.deposit_charge_id, business.stripeAccountId)
    await closeUnpaidPayment(appt.service_charge_id, business.stripeAccountId)

    // Only if nothing changed meanwhile (a double tap, or the client confirming).
    const { data: saved, error } = await supabase.from('appointments')
        .update(depositPaidPatch(appt, amountCents))
        .eq('id', appt.id).eq('business', ownBusiness.business_id)
        .eq('paid_deposit', false).eq('status', appt.status).eq('amount_due', appt.amount_due)
        .select('status, amount_due, paid_amount, deposit_price').maybeSingle()
    if (error) throw new Error(error.message)
    if (!saved) throw new Error('This appointment just changed. Refresh and try again.')

    if (appt.status === 'PENDING') {
        await runConfirmationSideEffects({
            id: appt.id,
            start: appt.start,
            end: appt.end,
            serviceName: (appt.service_data as any)?.name ?? 'Appointment',
            clientMetadata: appt.client_metadata as any,
        }, {
            id: business.id,
            name: business.name,
            email: business.email,
            accountSettings: business.accountSettings,
            completedStripeOnboarding: business.completedStripeOnboarding,
        })
    }
    return { status: saved.status, amountDue: saved.amount_due, paidAmount: saved.paid_amount, depositPrice: saved.deposit_price ?? amountCents }
}

const END_PAY_OFF = 'End of appointment pay is off. Turn it on in Booking Settings, under Payments & deposits.'

export type PaymentQr =
    | { paid: true }
    | { paid: false; url: string; amountCents: number }

/**
 * The payment QR a business shows a client in person. Only for its own
 * confirmed, unpaid appointments; once the client pays it reports paid, so
 * the open QR can switch to a confirmation.
 */
export const getPaymentQr = async (appointmentId: string): Promise<PaymentQr> => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    const { data: appt } = await supabase
        .from('appointments')
        .select('id, business, status, service_paid, amount_due, deposit_price, paid_deposit, substraction')
        .eq('id', appointmentId)
        .maybeSingle()
    if (!appt || appt.business !== ownBusiness.business_id) throw new Error('Appointment not found')
    if (appt.service_paid) return { paid: true }
    if (!ownBusiness.completed_stripe_onboarding) {
        throw new Error('Set up Monetization to take payments by QR code.')
    }
    if (!endPayEnabled(ownBusiness.account_settings)) throw new Error(END_PAY_OFF)
    if (!canShowPaymentQr(appt)) {
        throw new Error(appt.status === 'CONFIRMED'
            ? 'There is nothing left to pay for this appointment.'
            : 'Payment QR codes are only for confirmed appointments.')
    }
    return {
        paid: false,
        url: payLink(SITE_URL, appt.id),
        amountCents: remainingBalance(appt),
    }
}

export const sendPaymentLink = async (appointmentId: string) => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    if (!ownBusiness.completed_stripe_onboarding) {
        throw new Error('Set up Monetization to send payment links to clients.')
    }
    if (!endPayEnabled(ownBusiness.account_settings)) throw new Error(END_PAY_OFF)
    const resend = new Resend(process.env.RESEND_API_KEY)
    const appointment = await Appointment.fetchById(supabase, appointmentId)
    if (Array.isArray(appointment)) throw new Error('Appointment not found')
    if (appointment.businessId !== ownBusiness.business_id) throw new Error('Unauthorized')
    // Also after the automatic no-show / incomplete flags — see canPayBalance.
    if (!canPayBalance({
        status: appointment.status,
        service_paid: appointment.servicePaid,
        amount_due: appointment.amountDue,
        deposit_price: appointment.depositPrice,
        paid_deposit: appointment.paidDeposit,
        substraction: appointment.subtraction,
    })) throw new Error('There is nothing left to pay online for this appointment.')

    const business = await BusinessUser.fetch(supabase, appointment.businessId)

    const PaymentLinkEmail = (await import('../../../../emails/payment-link')).default
    const values = messageValues({ clientFirstName: appointment.clientMetadata.firstName, service: appointment.serviceData.name, businessName: business.name, start: (appointment as any).start, timezone: (business as any).accountSettings?.timezone })
    const admin = createAdminClient()
    const { error } = await resend.emails.send({
        from: 'payment <noreply@reminder.afroallure.co>',
        to: appointment.clientMetadata.email,
        subject: `Payment Due — ${appointment.serviceData.name}`,
        ...(await businessEmail(supabase as any, appointment.businessId, PaymentLinkEmail({
            intro: await emailIntroFor(admin as any, business.id, 'paymentLink', values),
            clientData: {
                firstName: appointment.clientMetadata.firstName,
                lastName: appointment.clientMetadata.lastName,
                email: appointment.clientMetadata.email,
                phoneNumber: appointment.clientMetadata.phoneNumber,
            },
            businessData: {
                id: business.id,
                name: business.name,
                email: business.email,
            },
            serviceName: appointment.serviceData.name,
            appointmentID: appointment.id,
        } as any))),
    })
    if (error) throw new Error('Failed to send payment link. Please try again.')

    // Also by text, for Growth businesses and clients who agreed.
    await sendSms(admin, {
        businessId: business.id,
        audience: 'client',
        to: appointment.clientMetadata.phoneNumber,
        clientConsent: clientConsentedToSms(appointment.clientMetadata),
        body: smsTemplates.clientPaymentLink({
            business: business.name,
            service: appointment.serviceData.name,
            url: payLink(SITE_URL, appointment.id),
            custom: await smsTextFor(admin as any, business.id, 'paymentLink', values),
        }),
    })
}

export const sendConfirmationLink = async (appointmentId: string) => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    const appointment = await Appointment.fetchById(supabase, appointmentId)
    if (Array.isArray(appointment)) throw new Error('Appointment not found')
    if (appointment.businessId !== ownBusiness.business_id) throw new Error('Unauthorized')
    if (appointment.status !== 'PENDING') throw new Error('Only pending appointments can have a confirmation link sent')

    const business = await BusinessUser.fetch(supabase, appointment.businessId)

    await AppointmentEmails.sendPendingConfirmation({
        clientMetadata: {
            firstName: appointment.clientMetadata.firstName,
            lastName: appointment.clientMetadata.lastName,
            email: appointment.clientMetadata.email,
        },
        businessData: {
            id: business.id,
            name: business.name,
            email: business.email,
            address: formatBusinessAddress(business.accountSettings?.business_address),
        },
        appointmentData: {
            id: appointment.id,
            start: appointment.start,
            end: appointment.end,
        },
        serviceName: appointment.serviceData.name,
        notifyBusiness: false,
    })
}


export const createNewManualAppointment = async (payload: CreateAppointmentPayload): Promise<AppointmentEvent> => {
    const supabase = await createClient()
    const ownBusiness = await requireOwnBusiness(supabase)
    const resend = new Resend(process.env.RESEND_API_KEY)

    assertBookableTimes(payload.startISO, payload.endISO)
    const c = payload.clientData
    if (!c?.firstName?.trim() || !c?.lastName?.trim() || !c?.email?.trim() || !c?.phoneNumber?.trim()) {
        throw new Error('Please enter client information')
    }

    try {
        // Same pricing as online booking (size/length/hair options, add-ons).
        // The business still picks its own end time on manual bookings.
        let priced: Awaited<ReturnType<typeof quoteFromDb>>
        try {
            priced = await quoteFromDb(supabase, {
                businessId: ownBusiness.business_id,
                serviceId: payload.serviceId,
                addonIds: payload.selectedAddons,
                selection: payload.styleSelection,
            })
        } catch (err) {
            if (err instanceof QuoteError) throw new Error(err.message)
            throw err
        }
        const { quote } = priced
        const selectedService = Service.fromRow(priced.service as any) as Service
        const addOns = quote.addons
        const totalPrice = quote.totalCents

        const policy = await BusinessPolicy.fetch(supabase, selectedService.business)
        // A deposit can only be collected once Stripe onboarding is complete.
        // Flat deposits are in dollars (they used to be saved here as cents).
        const requireDeposit = payload.deposit && policy.deposit.enabled && ownBusiness.completed_stripe_onboarding
        const depositPrice = requireDeposit ? calculateDeposit(policy.deposit as any, totalPrice) : 0
        // The processing fee applies to every booking, the ones the business adds too (src/features/deals).
        const admin = createAdminClient()
        const feeCents = (await hasColumn('appointments', 'processing_fee_cents'))
            ? await (async () => { const setup = await loadPricingSetup(admin, ownBusiness.business_id); return processingFeeCents(setup.fee, totalPrice, setup.tier) })()
            : 0

        const startISO = DateTime.fromISO(payload.startISO).toUTC().toISO()!
        const endISO = DateTime.fromISO(payload.endISO).toUTC().toISO()!
        await assertNoConflict(supabase, selectedService.business, startISO, endISO)

        const appointment = await Appointment.create(supabase, selectedService.business, {
            client_metadata: {
                firstName: c.firstName.trim(),
                lastName: c.lastName.trim(),
                email: c.email.trim(),
                phoneNumber: c.phoneNumber.trim(),
            },
            start: startISO,
            end: endISO,
            service_data: selectedService,
            status: 'PENDING',
            require_deposit: requireDeposit,
            paid_deposit: false,
            deposit_charge_id: "",
            reschedules: policy.rescheduleLimit,
            deposit_price: depositPrice,
            selected_addons: addOns,
            substraction: policy.deposit.settings.subtraction,
            amount_due: totalPrice + feeCents,
            selected_options: quote.selectedOptions,
            processing_fee_cents: feeCents,
        })
        if (Array.isArray(appointment)) throw new Error('Unexpected: appointment creation returned multiple results')

        // The business typed these details in, so the client joins its client
        // list now rather than only once the appointment is confirmed.
        // (Ownership was checked above; matching an existing client needs the service role.)
        await upsertBusinessClientAsAdmin({
            first_name: c.firstName.trim(),
            last_name: c.lastName.trim(),
            email: c.email.trim(),
            phone_number: c.phoneNumber.trim(),
        }, ownBusiness.business_id)

        rememberTimezone(supabase, ownBusiness, payload.timezone).catch(console.error)

        // The client has 24 hours to pay the deposit; after that it cancels itself.
        if (requireDeposit) {
            await expireUnpaidDepositTask.trigger(
                { appointmentId: appointment.id },
                { delay: DateTime.now().plus({ hours: DEPOSIT_WINDOW_HOURS }).toJSDate() }
            ).catch(err => console.error('Failed to schedule deposit expiry:', err))
        }

        try {
            await appointment.sendConfirmAppointmentEmail(resend, supabase)
        } catch (emailErr) {
            console.error('Failed to send new appointment email:', emailErr)
        }
        return {
            id: appointment.id,
            start: new Date(appointment.start),
            title: `${appointment.serviceData.name} with ${appointment.clientMetadata.firstName}`,
            end: new Date(appointment.end),
            clientData: { ...appointment.clientMetadata },
            serviceData: {
                id: appointment.serviceData.id,
                name: appointment.serviceData.name,
                business: appointment.businessId,
                description: appointment.serviceData.description,
                length: appointment.serviceData.length,
                price: appointment.serviceData.price,
                photo_url: appointment.serviceData.photo_url,
                imagePath: appointment.serviceData.imagePath,
                addons: appointment.serviceData.addons,
                categories: appointment.serviceData.categories,
                availability: appointment.serviceData.availability,
            },
            status: appointment.status,
            depositPrice: appointment.depositPrice,
            paidDeposit: appointment.paidDeposit,
            amountDue: appointment.amountDue,
            requiresDeposit: appointment.requireDeposit,
            paidAmount: appointment.paidAmount ?? 0,
            servicePaid: appointment.servicePaid ?? false,
            servicePaidType: appointment.servicePaidType ?? null,
            selectedAddons: addOns,
            refundStatus: 'NONE',
            refundedAmount: 0,
            hasOnlinePayment: false,
            selectedOptions: quote.selectedOptions,
        }
    } catch (error: any) {
        throw Error(error.message)
    }
}

export interface BusinessCancelOptions {
    /**
     * 'full' (default): refund everything paid online. 'keep': keep it — needs
     * a reason, recorded and shown to the client. 'handled': the refund panel
     * already refunded, so cancelling moves no money.
     */
    refund?: 'full' | 'keep' | 'handled'
    keepReason?: string | null
}

export const cancelAppointment = async (appointmentId: string, opts: BusinessCancelOptions = {}): Promise<{ id: string; status: string; cancellation: CancellationRecord | null }> => {
    const refund = opts.refund ?? 'full'
    const keepReason = opts.keepReason?.trim() ?? ''
    if (refund === 'keep' && keepReason.length < 3) throw new Error('Add a reason for keeping the payment.')
    const supabase = await createClient()
    // business_users.business_id is its own uuid, not the auth user id, so the
    // old `appointment.businessId !== user.id` check rejected every cancel.
    const ownBusiness = await requireOwnBusiness(supabase)
    const resend = new Resend(process.env.RESEND_API_KEY)

    // Fetch job ids before cancelling so we can stop scheduled jobs
    const { data: apptMeta } = await supabase
        .from('appointments')
        .select('reminder_ids, payment_link_id')
        .eq('id', appointmentId)
        .single()

    const appointment = await Appointment.fetchById(supabase, appointmentId)
    if (Array.isArray(appointment)) throw new Error('Appointment not found')
    if (appointment.businessId !== ownBusiness.business_id) throw new Error('Unauthorized')
    if (appointment.status === 'CANCELLED') throw new Error('This appointment is already cancelled.')

    const cancelled = await appointment.cancel(supabase)
    if (Array.isArray(cancelled)) throw new Error('Failed to cancel appointment')

    try {
        await cancelled.sendBusinessCancellationEmail(resend, supabase)
        await cancelled.sendClientCancellationEmail(resend, supabase)
    } catch (emailErr) {
        console.error('Failed to send cancellation emails:', emailErr)
    }

    await AppointmentReminders.cancelAll(apptMeta?.reminder_ids, apptMeta?.payment_link_id)
    // Tell waitlisted clients the time is free (after the response is sent).
    after(() => notifyWaitlistOfOpening(cancelled.id))

    // The business cancelled: the client gets everything back unless the business keeps it (with a reason).
    const cancellation = await settleCancellation(cancelled.id, {
        by: 'business',
        keepReason: refund === 'keep' ? keepReason : null,
        handled: refund === 'handled',
    }).catch(err => { console.error('cancelAppointment: settling failed:', err?.message); return null })

    return { id: cancelled.id, status: cancelled.status, cancellation }
}
