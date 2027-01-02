// What the companion app is told about an appointment, and what it may do
// with it. Pure. The rules match the dashboard's AppointmentDetailModal.

import { isOpenRequest } from '@/features/bookingRequests/requests'
import { describeSelectedOptions, remainingBalance } from '@/features/services/pricing'
import { canMarkDepositPaid } from '@/features/manualBooking/deposit'
import { canPayBalance, canShowPaymentQr } from '@/features/stripe/balance'
import type { Database } from '../../../lib/database.types'

type Row = Database['public']['Tables']['appointments']['Row']

export type MobileAction = 'accept' | 'decline' | 'confirm' | 'send-confirmation' | 'deposit-paid' | 'payment-link' | 'payment-qr' | 'complete' | 'no-show' | 'reschedule' | 'cancel' | 'refund'

/** `collectsBalances`: payment links and QR codes, which a business can turn off on their own. */
export function actionsFor(a: Row, canTakePayments: boolean, collectsBalances = canTakePayments): MobileAction[] {
    if (isOpenRequest(a)) return ['accept', 'decline']
    const out: MobileAction[] = []
    const late = a.status === 'NO_SHOW' || a.status === 'INCOMPLETE'
    if (a.status === 'PENDING') out.push(a.require_deposit ? 'send-confirmation' : 'confirm')
    if (canMarkDepositPaid(a)) out.push('deposit-paid')
    if (collectsBalances && canPayBalance(a)) out.push('payment-link')
    if (collectsBalances && canShowPaymentQr(a)) out.push('payment-qr')
    if (a.status === 'CONFIRMED' || (late && !a.service_paid && a.amount_due > 0)) out.push('complete')
    if (a.status === 'INCOMPLETE' && !a.service_paid && a.amount_due > 0) out.push('no-show')
    if (a.status === 'CONFIRMED') out.push('reschedule', 'cancel')
    if (canTakePayments && paidOnline(a) && a.refund_status !== 'FULL') out.push('refund')
    return out
}

/** Something was paid through Stripe. */
const paidOnline = (a: Row) =>
    (a.paid_deposit && !!a.deposit_charge_id) || (!!a.service_paid && a.service_paid_type === 'PLATFORM' && !!a.service_charge_id)

const client = (a: Row) => {
    const c = (a.client_metadata ?? {}) as Record<string, any>
    return { firstName: String(c.firstName ?? ''), lastName: String(c.lastName ?? ''), email: String(c.email ?? ''), phone: String(c.phoneNumber ?? '') }
}

/** For lists: no contact details, so they aren't kept on the phone for offline viewing. */
export function appointmentSummary(a: Row) {
    const { firstName, lastName } = client(a)
    return {
        id: a.id,
        start: a.start,
        end: a.end,
        status: a.status,
        service: String((a.service_data as any)?.name ?? 'Appointment'),
        client: { firstName, lastName },
        balanceCents: a.service_paid ? 0 : remainingBalance(a),
        paid: !!a.service_paid,
        depositPaid: a.paid_deposit,
        /** Set while it's a booking request waiting for an answer. */
        requestExpiresAt: isOpenRequest(a) ? a.approval_expires_at : null,
    }
}

export function appointmentDetail(a: Row, canTakePayments: boolean, collectsBalances = canTakePayments) {
    return {
        ...appointmentSummary(a),
        client: client(a),
        options: describeSelectedOptions(a.selected_options),
        addons: (a.selected_addons ?? []).map((x: any) => ({ name: String(x?.name ?? ''), priceCents: Number(x?.price ?? 0) })),
        totalCents: a.amount_due,
        depositCents: a.require_deposit ? a.deposit_price ?? 0 : 0,
        paidCents: a.paid_amount,
        tipCents: a.tip_cents,
        refundedCents: a.refunded_amount ?? 0,
        createdAt: a.created_at,
        actions: actionsFor(a, canTakePayments, collectsBalances),
    }
}

export type AppointmentSummary = ReturnType<typeof appointmentSummary>
export type AppointmentDetail = ReturnType<typeof appointmentDetail>

const MAX_RANGE_DAYS = 62

/** The dates asked for, or why they can't be used. */
export function readRange(from: string | null, to: string | null): { from: string; to: string } | { problem: string } {
    const a = Date.parse(from ?? ''), b = Date.parse(to ?? '')
    if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return { problem: 'Choose a start and end date.' }
    if (b - a > MAX_RANGE_DAYS * 86_400_000) return { problem: `Choose ${MAX_RANGE_DAYS} days or fewer.` }
    return { from: new Date(a).toISOString(), to: new Date(b).toISOString() }
}
