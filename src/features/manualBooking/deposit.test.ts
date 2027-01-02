import { describe, expect, it, vi } from 'vitest'
import { remainingBalance } from '@/features/services/pricing'
import { eventPaidOnlineCents } from '@/features/refunds/components/CancelRefundChoice'
import { paidOnlineCents } from '@/features/refunds/server/cancellation'
import { canMarkDepositPaid, depositAmountProblem, depositPaidPatch } from './deposit'

vi.mock('@/lib/stripe/stripeClient', () => ({ stripe: {} }))
vi.mock('@/lib/appointmentEmails/AppointmentEmails', () => ({ AppointmentEmails: {}, formatBusinessAddress: () => '' }))
vi.mock('@/features/refunds/server/domain', () => ({ refundCore: async () => ({}) }))
vi.mock('@/app/utils/supabase/admin', () => ({ createAdminClient: () => ({}) }))

const appt = (over: object = {}) => ({ status: 'CONFIRMED', paid_deposit: false, service_paid: false, amount_due: 15000, deposit_price: 0, substraction: false, paid_amount: 0, ...over })

describe('marking a deposit as paid', () => {
    it('is offered once, while the appointment is on and unpaid', () => {
        for (const status of ['PENDING', 'CONFIRMED', 'INCOMPLETE']) expect(canMarkDepositPaid(appt({ status }))).toBe(true)
        for (const status of ['CANCELLED', 'COMPLETED', 'PROCESSING', 'DENIED']) expect(canMarkDepositPaid(appt({ status }))).toBe(false)
        expect(canMarkDepositPaid(appt({ paid_deposit: true }))).toBe(false)
        expect(canMarkDepositPaid(appt({ service_paid: true }))).toBe(false)
        // A booking request has to be answered first.
        expect(canMarkDepositPaid(appt({ status: 'PENDING', approval_expires_at: '2099-01-01T00:00:00Z' }))).toBe(false)
    })
    it('takes the deposit off the amount due, once, whatever the deposit setting was', () => {
        for (const substraction of [true, false]) {
            const a = appt({ substraction })
            const after = { ...a, ...depositPaidPatch(a, 4000) }
            expect(after).toMatchObject({ amount_due: 11000, paid_amount: 4000, deposit_price: 4000, paid_deposit: true, status: 'CONFIRMED' })
            expect(remainingBalance(after)).toBe(11000)
        }
    })
    it('confirms an appointment that was waiting for its deposit, and leaves others as they were', () => {
        expect(depositPaidPatch(appt({ status: 'PENDING' }), 4000).status).toBe('CONFIRMED')
        expect(depositPaidPatch(appt({ status: 'INCOMPLETE' }), 4000)).not.toHaveProperty('status')
    })
    it('needs a real amount below the total', () => {
        for (const bad of [0, -5, 12.5, NaN, '40', undefined, 15000, 20000]) expect(depositAmountProblem(appt(), bad)).toBeTruthy()
        expect(depositAmountProblem(appt(), 14999)).toBeNull()
    })
})

describe('a deposit paid in person is never refunded to a card', () => {
    const row = (over: object = {}) => ({ paid_deposit: true, deposit_price: 4000, deposit_charge_id: '', service_paid: false, service_paid_type: null, paid_amount: 4000, refunded_amount: 0, no_show_fee_cents: 0, late_cancel_fee_cents: 0, ...over }) as any
    const event = (over: object = {}) => ({ hasOnlinePayment: false, paidAmount: 4000, refundedAmount: 0, paidDeposit: true, depositPrice: 4000, depositInPerson: true, ...over })
    it('on its own', () => {
        expect(paidOnlineCents(row())).toBe(0)
        expect(eventPaidOnlineCents(event())).toBe(0)
    })
    it('when the rest was paid online, only the rest is', () => {
        expect(paidOnlineCents(row({ service_paid: true, service_paid_type: 'PLATFORM', paid_amount: 15000 }))).toBe(11000)
        expect(eventPaidOnlineCents(event({ hasOnlinePayment: true, servicePaidType: 'PLATFORM', paidAmount: 15000 }))).toBe(11000)
    })
    it('online deposits still are', () => {
        expect(paidOnlineCents(row({ deposit_charge_id: 'pi_1' }))).toBe(4000)
        expect(eventPaidOnlineCents(event({ hasOnlinePayment: true, depositInPerson: false }))).toBe(4000)
    })
})
