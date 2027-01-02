// Cancels a manual appointment whose deposit wasn't paid within 24 hours.
// The confirmation email tells the client this happens. Scheduled by
// createNewManualAppointment and run by the Trigger.dev task in
// src/trigger/expireDeposit.ts — relative imports only: this runs inside
// Trigger.dev, which doesn't resolve the app's path aliases.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Resend } from 'resend'
import type Stripe from 'stripe'
import AppointmentCancelled from '../../../../emails/appointment-cancelled'
import CancelledAppointment from '../../../../emails/cancelled-appointment'
import { toZonedISO } from '../../../lib/timezone'
import { businessEmail } from '../../../lib/email/brand'

export const DEPOSIT_WINDOW_HOURS = 24

const FROM = 'notifications <noreply@reminder.afroallure.co>'

/** Deposit payments in these states may still go through, so the appointment is left alone. */
export const PAYING = new Set(['processing', 'requires_capture', 'succeeded'])

export interface PendingDepositRow {
    status: string | null
    require_deposit: boolean | null
    paid_deposit: boolean | null
}

/** Still waiting on its deposit: PENDING, needs a deposit, not paid. */
export function isUnpaidDeposit(row: PendingDepositRow | null | undefined): boolean {
    return !!row && row.status === 'PENDING' && row.require_deposit === true && row.paid_deposit !== true
}

export type ExpireResult = 'cancelled' | 'not-pending' | 'payment-in-progress' | 'missing'

export async function expireUnpaidDeposit(
    deps: { supabase: SupabaseClient<any>; stripe: Stripe; resend: Resend },
    appointmentId: string,
): Promise<ExpireResult> {
    const { supabase, stripe, resend } = deps
    const { data: appt } = await supabase
        .from('appointments')
        .select('id, status, require_deposit, paid_deposit, deposit_charge_id, business, start, end, client_metadata, service_data')
        .eq('id', appointmentId)
        .maybeSingle()
    if (!appt) return 'missing'
    if (!isUnpaidDeposit(appt)) return 'not-pending'

    const { data: business } = await supabase
        .from('business_users')
        .select('business_id, business_name, email, stripe_acc_id, account_settings')
        .eq('business_id', appt.business)
        .maybeSingle()

    // A client who is mid-payment right now keeps the spot; the webhook confirms it.
    if (appt.deposit_charge_id && business?.stripe_acc_id) {
        const pi = await stripe.paymentIntents.retrieve(appt.deposit_charge_id, { stripeAccount: business.stripe_acc_id })
        if (PAYING.has(pi.status)) return 'payment-in-progress'
        if (pi.status !== 'canceled') {
            await stripe.paymentIntents.cancel(pi.id, { stripeAccount: business.stripe_acc_id })
                .catch(err => console.error(`Couldn't cancel deposit payment ${pi.id}:`, err?.message))
        }
    }

    // Only flips a row that's still PENDING, so a confirm that lands at the same moment wins.
    const { data: cancelled } = await supabase
        .from('appointments')
        .update({ status: 'CANCELLED' })
        .eq('id', appt.id)
        .eq('status', 'PENDING')
        .select('id')
    if (!cancelled?.length) return 'not-pending'

    const tz = (business?.account_settings as any)?.timezone
    const client = (appt.client_metadata ?? {}) as any
    const props = {
        socials: { instagram: 'https://instagram.com/afroallure_' },
        serviceName: (appt.service_data as any)?.name ?? 'Appointment',
        clientData: { firstName: client.firstName ?? '', lastName: client.lastName ?? '' },
        businessData: { id: appt.business, name: business?.business_name ?? 'your stylist' },
        appointmentData: { id: appt.id, start: toZonedISO(appt.start, tz), end: toZonedISO(appt.end, tz) },
    }
    const sends: Promise<unknown>[] = []
    if (client.email) sends.push(resend.emails.send({ from: FROM, to: client.email, subject: 'Appointment Cancelled', ...(await businessEmail(supabase as any, appt.business, AppointmentCancelled(props))) }))
    if (business?.email) sends.push(resend.emails.send({ from: FROM, to: business.email, subject: 'Appointment Cancelled — deposit not paid', react: CancelledAppointment(props) }))
    const results = await Promise.allSettled(sends)
    for (const r of results) if (r.status === 'rejected') console.error('Deposit expiry email failed:', r.reason)

    return 'cancelled'
}
