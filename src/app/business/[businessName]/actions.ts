'use server'
import pool from "@/app/utils/dbPool";
import type { PoolClient } from "pg";
import { DateTime } from "luxon";
import { after } from "next/server";
import { Resend } from "resend";
import AppointmentRescheduled from "../../../../emails/appointment-rescheduled";
import RescheduledAppointment from "../../../../emails/rescheduled-appointment";
import { createAdminClient } from '@/app/utils/supabase/admin'
import { assignAddons } from "app/api/util/transformServices";
import { trackAppointmentRescheduled } from "../../../../lib/analytics";
import { NotificationType } from "@/lib/notifications/Notification";
import { formatBusinessAddress } from "@/lib/appointmentEmails/AppointmentEmails";
import { scheduleAndStoreReminders } from "@/features/shared/appointments/confirmation";
import { resolveTimezone, toZonedISO } from "@/lib/timezone";
import { loadSlotSetup, restForService, slotIsOpen } from "@/features/availability/server/slotData";
import { AppointmentReminders } from "@/features/shared/appointments/AppointmentReminders";
import { quoteFromDb } from "@/features/services/server/quote";
import { calculateDeposit, parsePrep, QuoteError, type StyleSelection } from "@/features/services/pricing";
import { consentForBooking } from '@/features/agreements/server/consent'
import { hasColumn } from '@/lib/db/columns'
import { isOpenRequest } from '@/features/bookingRequests/requests'
import { stripe } from "@/lib/stripe/stripeClient";
import { attributeReferral } from '@/features/referrals/server/attribute'
import { applyRewardCore } from '@/features/loyalty/server/applyReward'
import { codeDiscountEstimate, priceOnlineBooking, settleBookingPrice } from '@/features/deals/server/apply'
import { processingFeeCents } from '@/features/deals/processingFee'
import { businessEmail } from '@/lib/email/brand'
import { isWithinWindow, parseBookingWindow } from '@/features/automatedBooking/bookingWindow'
import { getBusinessTimezone } from '@/lib/businessTimezone'
import { notifyBusiness } from "@/lib/notifications/notify";

const resend = new Resend(process.env.RESEND_API_KEY);

export const fetchBusinessPolicies = async (policyId: string) => {
    const supabase = createAdminClient();
    const { data: policy, error } = await supabase.from('business_policies').select('*').eq('id', policyId).single()
    return policy
}


const SLOT_TAKEN = 'This time slot is no longer available. Please select another time.'

// Whether `start` is one of the times the booking/reschedule page offers:
// the same hours, breaks, rest times and scheduling rules, in the business's
// timezone. Runs inside the booking transaction.
async function isSlotOpen(client: PoolClient, opts: Parameters<typeof slotIsOpen>[1]): Promise<boolean> {
    return slotIsOpen(client, opts)
}

/** A race lost to another booking hits the no_overlapping_bookings rule; tell the client plainly. */
function slotTakenMessage(error: any): string {
    return error?.code === '23P01' ? SLOT_TAKEN : error?.message
}


export const rescheduleAppointment = async (appointmentID: string, timeSlot: {
    start: string;
    end: string;
    appointmentLength: number;
}, businessId: string, availability_id: string, _zone?: string) => {
    const client = await pool.connect()
    try {
        await client.query('BEGIN');
        const ogAppointment = (await client.query(`SELECT * FROM appointments WHERE id = $1 AND business = $2`, [appointmentID, businessId])).rows[0]
        if (!ogAppointment) throw new Error('Appointment not found.')
        if (ogAppointment.status === 'CANCELLED') throw new Error('This appointment was cancelled.')
        if (isOpenRequest(ogAppointment)) throw new Error('This booking hasn’t been accepted yet. You can move it once it is, or cancel the request and pick another time.')
        if (!(Number(ogAppointment.reschedules) > 0)) throw new Error('You have reached the maximum number of reschedules for this booking.')

        // The new time keeps the appointment's own length; the browser's end
        // time and length aren't trusted.
        const durationMinutes = Math.round((new Date(ogAppointment.end).getTime() - new Date(ogAppointment.start).getTime()) / 60000)
        const start = DateTime.fromISO(timeSlot.start, { setZone: true })
        if (!start.isValid || !(durationMinutes > 0)) throw new Error('Please pick a valid time.')
        timeSlot = { start: start.toISO()!, end: start.plus({ minutes: durationMinutes }).toISO()!, appointmentLength: durationMinutes }

        const availabilityId = ogAppointment.service_data?.availability ?? availability_id
        const availability = (await client.query(`SELECT availability_data FROM availabilities av WHERE av.id = $1 AND av.business_id = $2`, [availabilityId, businessId])).rows[0]?.availability_data
        if (!availability) throw new Error('No availability configuration found for this service')
        const open = await isSlotOpen(client, {
            businessId, availability, start: timeSlot.start, durationMinutes, excludeAppointmentId: appointmentID,
            serviceId: ogAppointment.service_data?.id, restMinutes: ogAppointment.rest_minutes ?? undefined,
        })
        if (!open) throw new Error(SLOT_TAKEN)

        // The new date must be open for booking now (Booking settings → When clients can book).
        const current = await client.query(`SELECT bp.booking_window, bp.book_ahead_value FROM business_users bu JOIN business_policies bp ON bp.id::text = bu.booking_policies::text WHERE bu.business_id = $1`, [businessId])
        if (current.rows[0] && !isWithinWindow(timeSlot.start, parseBookingWindow(current.rows[0].booking_window), current.rows[0].book_ahead_value, DateTime.now().setZone(await getBusinessTimezone(businessId)))) {
            throw new Error('That date isn’t open for booking yet. Please pick another time.')
        }

        // Enforce reschedule_day_limit
        if (ogAppointment.policy_id) {
            const policyRes = await client.query(
                `SELECT reschedule_day_limit FROM business_policies WHERE id = $1`,
                [ogAppointment.policy_id]
            )
            const rescheduleDayLimit = policyRes.rows[0]?.reschedule_day_limit ?? 0
            if (rescheduleDayLimit > 0) {
                const daysUntil = DateTime.fromJSDate(ogAppointment.start).diff(DateTime.now(), 'days').days
                if (daysUntil < rescheduleDayLimit) {
                    throw new Error(
                        `Rescheduling is not allowed within ${rescheduleDayLimit} day${rescheduleDayLimit !== 1 ? 's' : ''} of the appointment.`
                    )
                }
            }
        }

        // UPDATE appointment timeslot
        // FIXME: Update "updated_at" timestamp
        const appointment = (await client.query(`UPDATE appointments SET start = $1, "end" = $2, reschedules = $3 WHERE id = $4 RETURNING *`, [timeSlot.start, timeSlot.end, parseInt(ogAppointment.reschedules) - 1, appointmentID])).rows[0]
        const business = (await client.query(`SELECT * FROM business_users WHERE business_id = $1`, [appointment.business])).rows[0]
        await client.query('COMMIT')
        const businessAddress = formatBusinessAddress(business.account_settings?.business_address ?? {})
        try {
            await resend.emails.send({
                from: 'appointment-confirmed <noreply@reminder.afroallure.co>',
                to: appointment.client_metadata?.email,
                subject: "Appointment Rescheduled",
                ...(await businessEmail(createAdminClient() as any, appointment.business, AppointmentRescheduled({
                    socials: { instagram: "" },
                    clientData: {
                        firstName: appointment.client_metadata.firstName,
                        lastName: appointment.client_metadata.lastName,
                    },
                    businessData: {
                        id: business.business_id,
                        name: business.business_name,
                        businessAddress,
                    },
                    appointmentData: {
                        id: appointment.id,
                        start: toZonedISO(DateTime.fromJSDate(appointment.start).toISO()!, business.account_settings?.timezone),
                        end: toZonedISO(DateTime.fromJSDate(appointment.end).toISO()!, business.account_settings?.timezone),
                    },
                    serviceName: appointment.service_data.name,
                }))),
            })
            await resend.emails.send({
                from: 'appointment-confirmed <noreply@reminder.afroallure.co>',
                to: business?.email!,
                subject: "Booking Alert",
                react: RescheduledAppointment({
                    socials: { instagram: "" },
                    clientData: {
                        firstName: appointment.client_metadata.firstName,
                        lastName: appointment.client_metadata.lastName,
                    },
                    businessData: {
                        id: business.business_id,
                        name: business.business_name,
                        businessAddress,
                    },
                    appointmentData: {
                        id: appointment.id,
                        start: toZonedISO(DateTime.fromJSDate(appointment.start).toISO()!, business.account_settings?.timezone),
                        end: toZonedISO(DateTime.fromJSDate(appointment.end).toISO()!, business.account_settings?.timezone),
                    },
                    serviceName: appointment.service_data.name,
                }),
            })
        } catch (emailErr) {
            console.error('Failed to send reschedule emails:', emailErr)
        }

        trackAppointmentRescheduled({
            businessId: appointment.business,
            serviceId: appointment.service_data.id,
            serviceName: appointment.service_data.name,
            servicePrice: appointment.service_data.price,
            appointmentType: "",
        }).catch(console.error)

        // rescheduled-booking notification — non-critical
        after(async () => {
            try {
                const supabase = createAdminClient()
                await notifyBusiness(supabase, {
                    body: `${appointment.client_metadata.firstName} ${appointment.client_metadata.lastName} rescheduled their ${appointment.service_data.name} appointment to ${DateTime.fromJSDate(appointment.start).setZone(resolveTimezone(business.account_settings?.timezone)).toFormat('LLLL dd, yyyy')} at ${DateTime.fromJSDate(appointment.start).setZone(resolveTimezone(business.account_settings?.timezone)).toLocaleString(DateTime.TIME_SIMPLE)}.`,
                    title: 'Appointment Rescheduled',
                    business_id: appointment.business,
                    type: NotificationType.RescheduledBooking,
                    appointment_id: appointment.id,
                })
            } catch (notifErr) {
                console.error('Failed to insert rescheduled-booking notification:', notifErr)
            }
        })

        // Cancel old reminder jobs and schedule new ones — non-critical, so it
        // runs after the response; after() keeps the function alive until done.
        after(async () => {
            try {
                await AppointmentReminders.cancelAll(ogAppointment.reminder_ids, ogAppointment.payment_link_id)

                const supabase = createAdminClient()
                await scheduleAndStoreReminders(supabase, {
                    id: appointment.id,
                    start: DateTime.fromJSDate(appointment.start).toISO()!,
                    end: DateTime.fromJSDate(appointment.end).toISO()!,
                    serviceName: appointment.service_data.name,
                    clientMetadata: {
                        firstName: appointment.client_metadata.firstName,
                        lastName: appointment.client_metadata.lastName,
                        email: appointment.client_metadata.email,
                        phoneNumber: appointment.client_metadata.phoneNumber,
                    },
                }, {
                    id: business.business_id,
                    name: business.business_name,
                    email: business.email,
                    accountSettings: business.account_settings,
                    completedStripeOnboarding: !!business.completed_stripe_onboarding,
                })
            } catch (err) {
                console.error('Failed to manage reminders after public reschedule:', err)
            }
        })

        return appointment
    } catch (error: any) {
        await client.query('ROLLBACK')
        throw new Error(slotTakenMessage(error))
    } finally {
        client.release();
    }
}

export const bookAppointment = async (addons: any, paymentIntentID: string, businessId: string, policyId: string, serviceData: any, client_metadata: any, timeSlot: {
    start?: string;
    end?: string;
    appointmentLength: number;
}, _zone: string | undefined, styleSelection?: StyleSelection | null, acknowledged?: boolean, referralCode?: string | null, rewardCode?: string | null,
    /** Keys of the agreements the client ticked (src/features/agreements). */
    agreements?: string[]) => {
    // Price, duration, add-ons and the deposit come from the database. The
    // service object and amounts sent by the browser are not trusted.
    let priced: Awaited<ReturnType<typeof quoteFromDb>>
    try {
        priced = await quoteFromDb(createAdminClient(), {
            businessId,
            serviceId: serviceData?.id,
            addonIds: addons,
            selection: styleSelection,
        })
    } catch (err) {
        if (err instanceof QuoteError) throw new Error(err.message)
        throw err
    }
    const { service: dbService, quote } = priced
    if (parsePrep(dbService.prep)?.requireAgreement && !acknowledged) {
        throw new Error('Please confirm you have read the prep instructions and policies.')
    }
    if (!timeSlot.start || !DateTime.fromISO(timeSlot.start).isValid) throw new Error('Please pick a valid time.')
    timeSlot = {
        start: timeSlot.start,
        end: DateTime.fromISO(timeSlot.start).plus({ minutes: quote.durationMinutes }).toISO()!,
        appointmentLength: quote.durationMinutes,
    }

    const client = await pool.connect()
    try {
        await client.query('BEGIN');

        // Idempotency: if a PROCESSING appointment already exists for this PI, reuse it
        if (paymentIntentID.length) {
            const existing = await client.query(
                `SELECT * FROM appointments WHERE deposit_charge_id = $1 AND status = 'PROCESSING' LIMIT 1`,
                [paymentIntentID]
            )
            if (existing.rowCount && existing.rowCount > 0) {
                await client.query('COMMIT');
                return existing.rows[0]
            }
        }

        // Check slot availability
        const availabilities = (await client.query(`SELECT id, availability_data FROM availabilities av WHERE av.business_id = $1`, [businessId])).rows
        const availabilityRow = availabilities.find((av: any) => av.id === dbService.availability)
        if (!availabilityRow) throw new Error('No availability configuration found for this service')
        const availability = availabilityRow.availability_data

        const open = await isSlotOpen(client, { businessId, availability, start: timeSlot.start!, durationMinutes: quote.durationMinutes, serviceId: dbService.id })
        if (!open) throw new Error(SLOT_TAKEN)

        // Verify policy hasn't changed
        const policy = await client.query(`SELECT booking_policies FROM business_users bu WHERE bu.business_id = $1`, [businessId])
        if (policy.rows[0].booking_policies !== policyId) throw new Error('Business booking settings have changed. Please refresh and try again.')

        const businessPolicy = await client.query(`SELECT * FROM business_policies bp WHERE bp.id = $1`, [policy.rows[0].booking_policies])
        const policyRow = businessPolicy.rows[0]

        // When clients can book: the calendar hides closed dates, and this refuses them anyway.
        const zone = await getBusinessTimezone(businessId)
        if (!isWithinWindow(timeSlot.start!, parseBookingWindow(policyRow?.booking_window), policyRow?.book_ahead_value, DateTime.now().setZone(zone))) {
            throw new Error('That date isn’t open for booking yet. Please pick another time.')
        }

        // Totals in cents, from the shared pricing module. The deposit check
        // used to look for 'percentage' while settings save 'percent', so
        // percentage deposits were recorded as $0.
        const selectedAddonObjects = quote.addons
        const totalPriceCents = quote.totalCents
        // Deals and the processing fee (src/features/deals). The deposit is on
        // the price after the deal anyone gets, the same as the booking page showed.
        const admin = createAdminClient()
        const priced = await priceOnlineBooking(admin, {
            businessId, service: dbService, quote, start: timeSlot.start!, policyRow,
            contact: { email: String(client_metadata?.email ?? ''), phone: String(client_metadata?.phoneNumber ?? '') },
            code: rewardCode,
        })
        const depositAmountCents = priced.ready ? priced.open.depositCents : calculateDeposit(policyRow?.deposit, totalPriceCents)
        // One discount per booking: a deal, or the client's referral/reward code, whichever saves more.
        const codeIsDeal = !!priced.mine.deal?.code
        const codeEstimate = referralCode || (rewardCode && !codeIsDeal)
            ? await codeDiscountEstimate(admin, businessId, { referralCode, rewardCode: codeIsDeal ? null : rewardCode, billCents: totalPriceCents })
            : 0
        let dealNow = priced.mine.deal && priced.mine.dealCents > 0 && priced.mine.dealCents >= codeEstimate ? priced.mine.deal : null
        if (dealNow) {
            const { rows: [use] } = await client.query('SELECT public.deal_use($1) AS ok', [dealNow.id])
            if (!use?.ok) dealNow = null
        }
        const listFeeCents = processingFeeCents(priced.setup.fee, totalPriceCents, priced.setup.tier)
        const amountDueCents = dealNow ? priced.mine.totalCents : totalPriceCents + listFeeCents
        const rescheduleLimit = policyRow?.reschedule_limit ?? policyRow?.rescheduleLimit ?? 3

        // What the client agreed to, rebuilt from this policy and saved with the booking.
        const { rows: [biz] } = await client.query(`SELECT stripe_acc_id, business_name, completed_stripe_onboarding FROM business_users WHERE business_id = $1`, [businessId])
        const consent = await consentForBooking(policyRow, {
            businessName: biz?.business_name ?? '',
            totalCents: totalPriceCents,
            depositCents: depositAmountCents >= 50 ? depositAmountCents : null,
            stripeReady: !!biz?.completed_stripe_onboarding,
            accepted: agreements,
        })

        // The client must have paid exactly the deposit owed for this booking,
        // with their card saved when the policy has fees to charge it for.
        if (paymentIntentID.length) {
            const intent = await stripe.paymentIntents.retrieve(paymentIntentID, { stripeAccount: biz?.stripe_acc_id })
            if (intent.amount !== depositAmountCents) {
                throw new Error('The deposit amount has changed. Please refresh the page and try again.')
            }
            if (consent.terms.cardSaved && intent.setup_future_usage !== 'off_session') {
                throw new Error('Business booking settings have changed. Please refresh and try again.')
            }
        }
        const acknowledgedAt = acknowledged ? DateTime.now().toUTC().toISO() : null

        // Optional columns (style options / agreement) are only written when
        // used, so this works whether or not their migration has run yet.
        const extra: Record<string, unknown> = {}
        if (quote.selectedOptions) extra.selected_options = JSON.stringify(quote.selectedOptions)
        if (acknowledgedAt) extra.acknowledged_at = acknowledgedAt
        // New columns are only written once their migration has run.
        if (await hasColumn('appointments', 'agreements')) extra.agreements = JSON.stringify(consent.record)
        // Rest after this appointment, fixed now (the service's own, or the business default).
        if (await hasColumn('appointments', 'rest_minutes')) extra.rest_minutes = restForService(await loadSlotSetup(client, businessId), dbService.id)
        if (priced.ready) {
            extra.processing_fee_cents = dealNow ? priced.mine.feeCents : listFeeCents
            if (dealNow) { extra.deal_id = dealNow.id; extra.discount_cents = priced.mine.dealCents }
        }
        const insertAppointment = (fields: Record<string, unknown>) => {
            const all = { ...fields, ...extra }
            const cols = Object.keys(all)
            const sql = `INSERT INTO appointments (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`
            return client.query(sql, Object.values(all))
        }

        let appointment;
        if (paymentIntentID.length) {
            appointment = await insertAppointment({
                start: timeSlot.start, end: timeSlot.end, business: businessId, client_metadata,
                status: 'PROCESSING', service_data: dbService, deposit_charge_id: paymentIntentID,
                policy_id: policyId, require_deposit: true, paid_deposit: false, reschedules: rescheduleLimit,
                deposit_price: depositAmountCents, selected_addons: selectedAddonObjects, amount_due: amountDueCents,
            })
        } else {
            appointment = await insertAppointment({
                start: timeSlot.start, end: timeSlot.end, business: businessId, client_metadata,
                status: 'CONFIRMED', service_data: dbService, policy_id: policyId, require_deposit: false,
                paid_deposit: false, reschedules: rescheduleLimit, selected_addons: selectedAddonObjects,
                amount_due: amountDueCents,
            })
        }

        // A referral link takes the friend's discount off this booking; it's
        // checked and recorded in the same transaction as the appointment.
        let booked = appointment.rows[0]
        const referral = await attributeReferral(booked.id, referralCode, client)
        if (referral.discountCents > 0) {
            booked = (await client.query(`SELECT * FROM appointments WHERE id = $1`, [booked.id])).rows[0]
        }

        await client.query('COMMIT');

        // A reward code from the client (checked again here, and only for the
        // person it was issued to). Never blocks the booking.
        if (rewardCode?.trim() && referral.discountCents === 0 && !dealNow && !codeIsDeal) {
            const applied = await applyRewardCore(createAdminClient(), businessId, booked.id, { code: rewardCode },
                { email: String(client_metadata?.email ?? ''), phone: String(client_metadata?.phoneNumber ?? '') })
            if (applied.ok) booked = { ...booked, amount_due: Number(booked.amount_due) - applied.discountCents, discount_cents: applied.discountCents }
            else console.warn('Reward code not applied at booking:', applied.error)
        }
        // No deal went on at booking: add it now if no code discount did, and settle the fee.
        if (priced.ready && !dealNow) booked = (await settleBookingPrice(admin, booked.id, priced, true)) ?? booked
        return booked
    } catch (error: any) {
        await client.query('ROLLBACK')
        throw new Error(slotTakenMessage(error))
    } finally {
        client.release();
    }
}
