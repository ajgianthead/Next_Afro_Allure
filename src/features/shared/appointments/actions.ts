'use server'

import { codeDiscountEstimate, priceOnlineBooking, settleBookingPrice } from '@/features/deals/server/apply'
import { processingFeeCents } from '@/features/deals/processingFee'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { AppointmentEmails, formatBusinessAddress } from "@/lib/appointmentEmails/AppointmentEmails"
import { AppointmentReminders } from "@/features/shared/appointments/AppointmentReminders"
import { NotificationType } from "@/lib/notifications/Notification"
import { trackAppointmentBooked, trackAppointmentCancelled } from "../../../../lib/analytics"
import { isClientBannedFromBusiness } from "app/dashboard/(other)/clients/actions"
import { upsertBusinessClientAsAdmin } from "@/features/shared/clients/upsertBusinessClient"
import { scheduleAndStoreReminders, sendConfirmationTexts } from "@/features/shared/appointments/confirmation"
import { DateTime } from "luxon"
import { getBusyIntervals } from "./busyIntervals"
import { isSlotOpen } from "@/features/availability/server/slotCheck"
import { loadSlotSetup, loadSlotSetupVia, restForService } from "@/features/availability/server/slotData"
import { guardPublicAction } from "@/lib/abuse/guard"
import { quoteFromDb } from "@/features/services/server/quote"
import { parsePrep, QuoteError, type StyleSelection } from "@/features/services/pricing"
import { resolveTimezone } from "@/lib/timezone"
import { after } from "next/server"
import { notifyWaitlistOfOpening } from "@/features/waitlist/server/notify"
import { attributeReferral } from '@/features/referrals/server/attribute'
import { applyRewardCore } from '@/features/loyalty/server/applyReward'
import { consentForBooking } from '@/features/agreements/server/consent'
import { previewClientCancellation, settleCancellation, type CancellationRecord } from '@/features/refunds/server/cancellation'
import { verifiedCardSetup } from '@/features/noShowFees/server/cardSetupCheck'
import { needsApproval, requestExpiry } from '@/features/bookingRequests/requests'
import { sendRequestEmail } from '@/features/bookingRequests/server/notify'
import { hasColumn, onlyExistingColumns } from '@/lib/db/columns'
import { Resend } from 'resend'
import { sendSms } from '@/lib/sms/send'
import { formatWhen, smsTemplates } from '@/lib/sms/templates'
import { expireBookingRequestTask } from 'trigger/expireBookingRequest'

export const getAppointmentByIdAction = async (id: string) => {
    const supabase = createAdminClient()
    const { data: appointment, error } = await supabase
        .from('appointments')
        .select('*, business_users(business_name)')
        .eq('id', id)
        .single()
    if (error) throw new Error(error.message)
    return appointment
}

export const cancelClientAppointmentAction = async (
    id: string,
    /** Ignored: the deadline uses the stored start time. Kept so existing callers don't change. */
    _start: string,
    end: string,
    reasons: string[]
) => {
    const supabase = createAdminClient()

    // A refund policy settles the money (refund, credit, late fee) instead of
    // blocking; without one, the old cancel-by limit still blocks.
    const preview = await previewClientCancellation(id)
    if (preview.blocked) return { ok: false as const, error: preview.blocked }

    // Only an appointment that isn't already cancelled (a double click settles once).
    const { data: rows, error } = await supabase
        .from('appointments')
        .update({ status: 'CANCELLED', cancellation_reason: reasons })
        .eq('id', id)
        .neq('status', 'CANCELLED')
        .select('*, business_users(*)')
    if (error) throw new Error(error.message)
    const data = rows?.[0]
    if (!data) return { ok: false as const, error: 'This appointment has already been cancelled.' }

    const cancellation = await settleCancellation(id, { by: 'client' })
        .catch(err => { console.error('cancelClientAppointmentAction: settling failed:', err?.message); return null })

    const settings = data.business_users.account_settings as any
    const client_metadata = data.client_metadata as any
    const service_data = data.service_data as any

    const addr = settings?.business_address
    const emailData = {
        clientMetadata: {
            firstName: client_metadata?.firstName,
            lastName: client_metadata?.lastName,
            email: client_metadata?.email,
        },
        businessData: {
            id: data.business,
            name: data.business_users.business_name,
            email: data.business_users.email,
            address: formatBusinessAddress(addr),
        },
        appointmentData: {
            id: data.id,
            start: DateTime.fromISO(data.start).toISO()!,
            end: DateTime.fromISO(data.end).toISO()!,
        },
        serviceName: service_data?.name,
        notifyBusiness: settings?.notifications?.email,
    }

    await AppointmentEmails.sendCancelled(emailData).catch(console.error)

    const { error: notifError } = await supabase.from('notifications').insert({
        body: `${client_metadata?.firstName} just cancelled their appointment on ${DateTime.fromISO(data.start).setZone(resolveTimezone(settings?.timezone)).toFormat('LLLL dd, yyyy')} @ ${DateTime.fromISO(data.start).setZone(resolveTimezone(settings?.timezone)).toLocaleString(DateTime.TIME_SIMPLE)}`,
        title: "‼️Cancelled Appointment Alert‼️",
        read: false,
        business_id: data.business,
        type: NotificationType.CancelledBooking,
        appointment_id: data.id,
    })
    if (notifError) console.error(notifError)

    await AppointmentReminders.cancelAll(data.reminder_ids, data.payment_link_id)
    // Tell waitlisted clients the time is free (after the response is sent).
    after(() => notifyWaitlistOfOpening(data.id))

    trackAppointmentCancelled({
        appointmentType: '',
        businessId: data.business,
        serviceId: service_data?.id,
        serviceName: service_data?.name,
        servicePrice: service_data?.price,
    }).catch(console.error)

    // Only what the cancel page shows (this is a public link).
    return {
        ok: true as const,
        explanation: cancellation && !cancellation.manual ? cancelledSummary(cancellation) : null,
        creditCode: cancellation?.credit_code ?? null,
        refundError: !!cancellation?.refund_error,
    }
}

/** What happened to the client's money, after the fact. */
function cancelledSummary(c: CancellationRecord): string {
    const usd = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`
    const parts: string[] = []
    if (c.credit_code) parts.push(`You have ${usd(c.refund_cents)} in credit toward a new booking.`)
    else if (c.refunded_cents) parts.push(`${usd(c.refunded_cents)} is on its way back to your card; it usually arrives in 5–10 business days.`)
    const kept = c.paid_cents - (c.credit_code ? c.refund_cents : c.refunded_cents)
    if (kept > 0 && !c.refund_error) parts.push(`${usd(kept)} of your payment was kept under the cancellation policy.`)
    if (c.late_fee_status === 'succeeded') parts.push(`A ${usd(c.late_fee_cents)} late cancellation fee was charged to your saved card.`)
    return parts.join(' ') || 'Nothing was charged or refunded.'
}

/** What cancelling now would mean for the client's money (the cancel page shows it first). */
export const getCancellationPreviewAction = async (id: string) => {
    const preview = await previewClientCancellation(id)
    return {
        blocked: preview.blocked,
        note: preview.legacyNote,
        explanation: preview.outcome?.explanation ?? null,
        refundCents: preview.outcome?.refundCents ?? 0,
        keptCents: preview.outcome?.keptCents ?? 0,
        lateFeeCents: preview.outcome?.lateFeeCents ?? 0,
        payout: preview.outcome?.payout ?? 'cash',
    }
}

export const createAppointmentAction = async (body: {
    business: string
    client_metadata: any
    start: string
    end: string
    status: string
    service_data: any
    policy_id: string
    require_deposit: boolean
    paid_deposit: boolean
    deposit_charge_id: string
    reschedules: number
    deposit_price: number | null
    selected_addons: any[]
    /** Size / length / hair chosen for services with style options. */
    style_selection?: StyleSelection | null
    /** Client ticked the prep / policy agreement. */
    acknowledged?: boolean
    /** Code from a client's referral link (?ref=), checked on the server. */
    referral_code?: string | null
    /** A reward code the client entered, applied only if it's theirs. */
    reward_code?: string | null
    /** Cloudflare Turnstile token from the booking form. */
    turnstile_token?: string | null
    /** Keys of the agreements the client ticked (src/features/agreements). */
    agreements?: string[]
    /** The card the client saved for fees (Stripe SetupIntent), when the policy needs one. */
    setup_intent_id?: string | null
}) => {
    // Public and unauthenticated: stop scripts filling a calendar or sending
    // confirmation emails to strangers. Returned (not thrown) so the person
    // sees why; Next hides thrown messages in production.
    const blocked = await guardPublicAction('booking', {
        turnstileToken: body.turnstile_token,
        perIp: { max: 10, window: '10 m' },
        perKey: { key: String(body.business), max: 30, window: '1 h' },
    })
    if (blocked) return { blocked }

    const isBanned = await isClientBannedFromBusiness(
        body.client_metadata?.email,
        body.client_metadata?.phoneNumber,
        body.business
    )
    if (isBanned) throw new Error('This business is not accepting bookings from you.')

    // This is a public endpoint writing with the service role, so nothing the
    // browser sends about price, deposit or status is trusted: the service,
    // add-ons, policy and amount owed all come from the database.
    const supabase = createAdminClient()

    const start = DateTime.fromISO(body.start)
    if (!start.isValid) throw new Error('Please pick a valid time.')
    if (start < DateTime.now().minus({ minutes: 5 })) throw new Error('That time has already passed. Please pick another.')

    const cm = body.client_metadata ?? {}
    const clientMetadata = {
        firstName: String(cm.firstName ?? '').trim().slice(0, 100),
        lastName: String(cm.lastName ?? '').trim().slice(0, 100),
        email: String(cm.email ?? '').trim().slice(0, 254),
        phoneNumber: String(cm.phoneNumber ?? '').trim().slice(0, 40),
        // Only ever true from the booking form's unticked-by-default checkbox.
        smsConsent: cm.smsConsent === true,
    }
    if (!clientMetadata.firstName || !clientMetadata.lastName || !clientMetadata.email || !clientMetadata.phoneNumber) {
        throw new Error('Please fill in all contact information fields')
    }

    const { data: business } = await supabase
        .from('business_users')
        .select('business_id, booking_policies, completed_stripe_onboarding, business_name, stripe_acc_id')
        .eq('business_id', body.business)
        .single()
    if (!business) throw new Error('Business not found.')

    // Price, duration and add-ons come from the database, never the browser.
    let priced: Awaited<ReturnType<typeof quoteFromDb>>
    try {
        priced = await quoteFromDb(supabase, {
            businessId: business.business_id,
            serviceId: body.service_data?.id,
            addonIds: body.selected_addons,
            selection: body.style_selection,
        })
    } catch (err) {
        if (err instanceof QuoteError) throw new Error(err.message)
        throw err
    }
    const { service, quote } = priced
    if (parsePrep(service.prep)?.requireAgreement && !body.acknowledged) {
        throw new Error('Please confirm you have read the prep instructions and policies.')
    }
    // The end time follows the chosen style's real duration.
    const end = start.plus({ minutes: quote.durationMinutes })

    const { data: policy } = await supabase
        .from('business_policies')
        .select('*')
        .eq('id', business.booking_policies)
        .maybeSingle()
    if ((policy?.deposit as any)?.enabled && business.completed_stripe_onboarding) {
        throw new Error('This business requires a deposit to book.')
    }

    // What the client agreed to, rebuilt from the policy; and the card they
    // saved when the policy has a no-show or late cancellation fee.
    // Returned (not thrown) so the client sees the message in production.
    let consent: Awaited<ReturnType<typeof consentForBooking>>
    let cardOnFile: Record<string, unknown> | null
    try {
        consent = await consentForBooking(policy, {
            businessName: business.business_name ?? '',
            totalCents: quote.totalCents,
            depositCents: null,
            stripeReady: !!business.completed_stripe_onboarding && !!business.stripe_acc_id,
            accepted: body.agreements,
        })
        cardOnFile = consent.terms.cardSaved
            ? {
                ...(await verifiedCardSetup(business.stripe_acc_id!, business.business_id, body.setup_intent_id)),
                no_show_fee_cents: consent.terms.noShowFeeCents,
            }
            : null
    } catch (err: any) {
        return { blocked: String(err?.message ?? 'Please check the agreements and try again.') }
    }

    // Same rules as the booking page: inside the business's hours (in its
    // timezone) and clear of every appointment that isn't cancelled.
    const open = await isSlotOpen({
        businessId: business.business_id,
        availabilityId: service.availability,
        start: body.start,
        serviceId: service.id,
        durationMinutes: quote.durationMinutes,
    })
    if (!open) throw new Error('That time was just booked. Please pick another.')

    // Deals and the processing fee (src/features/deals). One discount per
    // booking: a deal, or the client's referral/reward code, whichever saves more.
    const pricedBooking = await priceOnlineBooking(supabase, {
        businessId: business.business_id, service, quote, start: body.start, policyRow: policy,
        contact: { email: clientMetadata.email, phone: clientMetadata.phoneNumber }, code: body.reward_code,
    })
    const codeIsDeal = !!pricedBooking.mine.deal?.code
    const codeEstimate = body.referral_code || (body.reward_code && !codeIsDeal)
        ? await codeDiscountEstimate(supabase, business.business_id, { referralCode: body.referral_code, rewardCode: codeIsDeal ? null : body.reward_code, billCents: quote.totalCents })
        : 0
    let dealNow = pricedBooking.mine.deal && pricedBooking.mine.dealCents > 0 && pricedBooking.mine.dealCents >= codeEstimate ? pricedBooking.mine.deal : null
    if (dealNow) {
        const { data: used } = await supabase.rpc('deal_use' as any, { p_deal: dealNow.id })
        if (!used) dealNow = null
    }
    const listFeeCents = processingFeeCents(pricedBooking.setup.fee, quote.totalCents, pricedBooking.setup.tier)
    const dealFields: Record<string, unknown> = pricedBooking.ready
        ? dealNow
            ? { processing_fee_cents: pricedBooking.mine.feeCents, deal_id: dealNow.id, discount_cents: pricedBooking.mine.dealCents }
            : { processing_fee_cents: listFeeCents }
        : {}

    // The business accepts bookings itself: hold the time as a request.
    const requestExpiresAt = needsApproval(policy as any) && await hasColumn('appointments', 'approval_expires_at')
        ? requestExpiry(Date.now(), body.start)
        : null

    const { data, error } = await supabase
        .from('appointments')
        .insert([await onlyExistingColumns('appointments', {
            business: business.business_id,
            client_metadata: clientMetadata,
            start: start.toUTC().toISO()!,
            end: end.toUTC().toISO()!,
            status: requestExpiresAt ? 'PENDING' : 'CONFIRMED',
            ...(requestExpiresAt ? { approval_expires_at: requestExpiresAt } : {}),
            service_data: service,
            policy_id: policy?.id ?? null,
            require_deposit: false,
            paid_deposit: false,
            deposit_charge_id: '',
            reschedules: Number(policy?.reschedule_limit ?? 0),
            deposit_price: null,
            selected_addons: quote.addons,
            // New columns are only written when used, so this works whether or
            // not the style-options migration has run yet.
            ...(quote.selectedOptions ? { selected_options: quote.selectedOptions as any } : {}),
            ...(body.acknowledged ? { acknowledged_at: DateTime.now().toUTC().toISO() } : {}),
            agreements: consent.record as any,
            ...(cardOnFile ? { card_on_file: cardOnFile as any } : {}),
            amount_due: dealNow ? pricedBooking.mine.totalCents : quote.totalCents + (pricedBooking.ready ? listFeeCents : 0),
            ...dealFields,
            // Rest after this appointment, fixed now (the service's own, or the business default).
            rest_minutes: restForService(await loadSlotSetupVia(supabase, business.business_id), service.id),
        } as Record<string, any>, ['agreements', 'card_on_file', 'rest_minutes']) as any])
        .select('*, business_users(*)')
        .single()
    // no_overlapping_bookings: someone else booked it in the same moment.
    if (error?.code === '23P01') throw new Error('That time was just booked. Please pick another.')
    if (error) throw new Error(error.message)

    // A referral link takes the friend's discount off this booking. Runs before
    // the client is added to the clientele, so they still count as new.
    const referral = await attributeReferral(data.id, body.referral_code)
    if (referral.discountCents > 0) {
        data.amount_due = Number(data.amount_due) - referral.discountCents
        data.discount_cents = referral.discountCents
    } else if (body.reward_code?.trim() && !dealNow && !codeIsDeal) {
        // A reward code from the client, checked again here and only for the person it was issued to.
        const applied = await applyRewardCore(supabase, business.business_id, data.id, { code: body.reward_code },
            { email: clientMetadata.email, phone: clientMetadata.phoneNumber })
        if (applied.ok) {
            data.amount_due = Number(data.amount_due) - applied.discountCents
            data.discount_cents = applied.discountCents
        } else console.warn('Reward code not applied at booking:', applied.error)
    }
    // No deal went on at booking: add it now if no code discount did, and settle the fee.
    if (pricedBooking.ready && !dealNow) {
        const settled = await settleBookingPrice(supabase, data.id, pricedBooking, true)
        if (settled) Object.assign(data, { amount_due: settled.amount_due, discount_cents: settled.discount_cents, deal_id: settled.deal_id, processing_fee_cents: settled.processing_fee_cents })
    }

    const settings = data.business_users.account_settings as any
    const client_metadata = data.client_metadata as any
    const service_data = data.service_data as any

    const addr = settings?.business_address
    const emailData = {
        clientMetadata: {
            firstName: client_metadata?.firstName,
            lastName: client_metadata?.lastName,
            email: client_metadata?.email,
        },
        businessData: {
            id: data.business,
            name: data.business_users.business_name,
            email: data.business_users.email,
            address: formatBusinessAddress(addr),
        },
        appointmentData: {
            id: data.id,
            start: DateTime.fromISO(data.start).toISO()!,
            end: DateTime.fromISO(data.end).toISO()!,
        },
        serviceName: service_data?.name,
        notifyBusiness: settings?.notifications?.email,
    }

    try {
        if (requestExpiresAt) {
            const when = formatWhen(data.start, resolveTimezone(settings?.timezone))
            await expireBookingRequestTask.trigger({ appointmentId: data.id }, { delay: new Date(requestExpiresAt) })
                .catch(err => console.error('Failed to schedule request expiry:', err))
            const mail = { supabase, resend: new Resend(process.env.RESEND_API_KEY) }
            await Promise.all([
                sendRequestEmail(mail, 'received', data, data.business_users),
                // Sent even with booking alerts off: an unanswered request expires.
                sendRequestEmail(mail, 'new', data, data.business_users),
                sendSms(supabase, {
                    businessId: data.business,
                    audience: 'business',
                    body: smsTemplates.businessBookingRequest({
                        client: `${client_metadata?.firstName} ${client_metadata?.lastName}`.trim(), service: service_data?.name, when,
                    }),
                }),
            ])
            const { error: notifError } = await supabase.from('notifications').insert({
                body: `${client_metadata?.firstName} ${client_metadata?.lastName} would like to book ${service_data?.name} on ${when}. Accept or decline it before it expires.`,
                title: 'New Booking Request',
                read: false,
                business_id: data.business,
                type: NotificationType.NewBooking,
                appointment_id: data.id,
            })
            if (notifError) console.error('Failed to insert new-booking notification:', notifError)
        } else if (data.status === 'CONFIRMED') {
            await AppointmentEmails.sendConfirmed(emailData)
            const { error: notifError } = await supabase.from('notifications').insert({
                body: `${client_metadata?.firstName} ${client_metadata?.lastName} just booked ${service_data?.name} on ${DateTime.fromISO(data.start).setZone(resolveTimezone(settings?.timezone)).toFormat('LLLL dd, yyyy')} at ${DateTime.fromISO(data.start).setZone(resolveTimezone(settings?.timezone)).toLocaleString(DateTime.TIME_SIMPLE)}.`,
                title: 'New Booking',
                read: false,
                business_id: data.business,
                type: NotificationType.NewBooking,
                appointment_id: data.id,
            })
            if (notifError) console.error('Failed to insert new-booking notification:', notifError)
            await scheduleAndStoreReminders(supabase, {
                id: data.id,
                start: DateTime.fromISO(data.start).toISO()!,
                end: DateTime.fromISO(data.end).toISO()!,
                serviceName: service_data?.name,
                clientMetadata: {
                    firstName: client_metadata?.firstName,
                    lastName: client_metadata?.lastName,
                    email: client_metadata?.email,
                    phoneNumber: client_metadata?.phoneNumber,
                },
            }, {
                id: data.business,
                name: data.business_users.business_name,
                email: data.business_users.email,
                accountSettings: settings,
                completedStripeOnboarding: !!data.business_users.completed_stripe_onboarding,
            })
            await sendConfirmationTexts(createAdminClient(), {
                id: data.id,
                start: DateTime.fromISO(data.start).toISO()!,
                end: DateTime.fromISO(data.end).toISO()!,
                serviceName: service_data?.name,
                clientMetadata: client_metadata,
            }, { id: data.business, name: data.business_users.business_name, accountSettings: settings }, { notifyBusiness: true })
        }
    } catch (err) {
        console.error('Post-create side effects failed:', err)
    }

    trackAppointmentBooked({
        businessId: data.business,
        serviceId: service_data?.id,
        serviceName: service_data?.name,
        servicePrice: service_data?.price,
        appointmentType: '',
    }).catch(console.error)

    // Public booking path — no business session, so use the service-role helper.
    // Someone whose request isn't accepted yet joins the client list when it is.
    if (!requestExpiresAt) await upsertBusinessClientAsAdmin({
        first_name: client_metadata?.firstName,
        last_name: client_metadata?.lastName,
        email: client_metadata?.email,
        phone_number: client_metadata?.phoneNumber,
    }, data.business)

    // Only what the booking page needs (this is a public endpoint).
    return { id: data.id as string, requested: !!requestExpiresAt }
}

/**
 * Public pages (reschedule, payment) look a business up by the id in the
 * link, so this is effectively a public endpoint — return only public fields.
 */
export const getBusinessByIdAction = async (businessId: string) => {
    const supabase = createAdminClient()
    const { data, error } = await supabase
        .from('business_users')
        .select('business_id, business_name, url_name, stripe_acc_id, account_settings')
        .eq('business_id', businessId)
        .single()
    if (error) throw new Error(error.message)
    // Only the timezone leaves the server, not the rest of the settings.
    const { account_settings, ...business } = data
    return { ...business, timezone: resolveTimezone((account_settings as any)?.timezone) }
}

/** Busy start/end times for the public reschedule page — no client details. */
export const getBusyIntervalsAction = async (businessId: string) => {
    const supabase = createAdminClient()
    return getBusyIntervals(supabase, businessId)
}

/**
 * The reschedule page's slot data: the business's scheduling rules and
 * services, busy times without this appointment, and this appointment's rest.
 * Public (the emailed link): start/end times only, nothing about other clients.
 */
export const getRescheduleSlotDataAction = async (businessId: string, appointmentId: string) => {
    const admin = createAdminClient()
    const setup = await loadSlotSetupVia(admin, businessId)
    const { data: appt } = await admin.from('appointments').select('*').eq('id', appointmentId).eq('business', businessId).maybeSingle()
    if (!appt) throw new Error('Appointment not found.')
    return {
        scheduling: setup.scheduling,
        services: setup.services,
        busy: await getBusyIntervals(null, businessId, { excludeAppointmentId: appointmentId }),
        restAfter: appt.rest_minutes ?? restForService(setup, (appt.service_data as any)?.id),
    }
}

export const getPolicyByIdAction = async (policyId: string) => {
    const supabase = createAdminClient()
    const { data, error } = await supabase
        .from('business_policies')
        .select('*')
        .eq('id', policyId)
        .single()
    if (error) throw new Error(error.message)
    return data
}
