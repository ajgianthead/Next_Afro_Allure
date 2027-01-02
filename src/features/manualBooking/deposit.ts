// Deposits a business was paid directly (cash, Zelle, Cash App…) and marks
// paid itself. Pure: used by the dashboard, the companion app and the server.
//
// A paid deposit with no deposit_charge_id wasn't paid through Stripe, so it
// can never be refunded to a card (see depositInPerson).

import { remainingBalance } from '@/features/services/pricing'
import { isOpenRequest } from '@/features/bookingRequests/requests'

interface DepositRow {
    status: string | null
    paid_deposit: boolean | null
    service_paid?: boolean | null
    amount_due: number
    deposit_price?: number | null
    substraction?: boolean | null
    paid_amount?: number | null
    approval_expires_at?: string | null
    approval_outcome?: string | null
}

const MARKABLE = ['PENDING', 'CONFIRMED', 'INCOMPLETE']

/** Nothing paid yet, and the appointment is still on (or ended without being paid). */
export function canMarkDepositPaid(a: DepositRow): boolean {
    return !a.paid_deposit && !a.service_paid && MARKABLE.includes(a.status ?? '') && !isOpenRequest(a) && a.amount_due > 1
}

/** Why this amount can't be recorded as the deposit, or null. */
export function depositAmountProblem(a: DepositRow, cents: unknown): string | null {
    if (typeof cents !== 'number' || !Number.isInteger(cents) || cents <= 0) return 'Enter how much they paid.'
    if (cents >= remainingBalance(a)) return 'That covers the whole appointment. Mark the appointment as paid instead.'
    return null
}

/** What changes on the appointment. The deposit comes off the amount due, whatever the business's deposit setting. */
export function depositPaidPatch(a: DepositRow, cents: number) {
    return {
        paid_deposit: true,
        require_deposit: true,
        deposit_price: cents,
        deposit_charge_id: '',
        substraction: true,
        amount_due: a.amount_due - cents,
        paid_amount: Number(a.paid_amount ?? 0) + cents,
        // A deposit holds the time, so an appointment waiting for one is booked.
        ...(a.status === 'PENDING' ? { status: 'CONFIRMED' as const } : {}),
    }
}

/** The deposit was paid to the business directly, not through Stripe. */
export const depositInPerson = (a: { paid_deposit?: boolean | null; deposit_charge_id?: string | null }): boolean =>
    !!a.paid_deposit && !a.deposit_charge_id
