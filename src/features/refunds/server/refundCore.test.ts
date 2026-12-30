import { beforeEach, describe, expect, it, vi } from 'vitest'

// Stripe state for one appointment with a $50 deposit.
let charge = { amount_captured: 5000, amount_refunded: 0, disputed: false }
let balanceCents = 100000
let created: { amount: number; idempotencyKey: string }[] = []

vi.mock('@/lib/stripe/stripeClient', () => ({
    stripe: {
        paymentIntents: { retrieve: async () => ({ id: 'pi_dep', status: 'succeeded', latest_charge: charge }) },
        balance: { retrieve: async () => ({ available: [{ amount: balanceCents, currency: 'usd' }], pending: [] }) },
        refunds: {
            create: async (params: any, opts: any) => {
                created.push({ amount: params.amount, idempotencyKey: opts.idempotencyKey })
                return { id: 're_1', status: 'succeeded', amount: params.amount, payment_intent: 'pi_dep', metadata: params.metadata }
            },
        },
    },
}))
vi.mock('./sync', () => ({ APP_REFUND_SOURCE: 'afroallure_app', syncStripeRefund: async () => null }))
vi.mock('@/app/utils/supabase/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/app/utils/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/appointmentEmails/AppointmentEmails', () => ({ AppointmentEmails: {}, formatBusinessAddress: () => '' }))
vi.mock('@/features/manualBooking/server/domain', () => ({ cancelAppointment: async () => ({}) }))
vi.mock('./cancellation', () => ({ policyForAppointment: async () => ({ refundPolicy: null, cancelDayLimit: 0 }) }))
vi.mock('@/lib/auth/requireBusinessOwner', () => ({ requireOwnBusinessId: async () => 'b1' }))

const { refundCore } = await import('./domain')

const appt = { id: 'a1', business: 'b1', paid_deposit: true, deposit_charge_id: 'pi_dep', service_paid: false } as any
const run = (amount: number, prefix = 'cancel-a1') => refundCore({
    appt, stripeAccountId: 'acct_1', scope: 'CUSTOM', amount, reason: 'policy_refund', note: '', idempotencyPrefix: prefix, initiatedBy: null,
})

describe('refundCore', () => {
    beforeEach(() => {
        charge = { amount_captured: 5000, amount_refunded: 0, disputed: false }
        balanceCents = 100000
        created = []
    })

    it('refunds the amount with a fixed idempotency key per appointment', async () => {
        const res = await run(2500)
        expect(res).toMatchObject({ ok: true, refundedNow: 2500, depositRefunded: 2500, pending: false })
        expect(created).toEqual([{ amount: 2500, idempotencyKey: 'cancel-a1-DEPOSIT' }])
    })

    it('never refunds more than is left on the payment', async () => {
        charge.amount_refunded = 4000
        const res = await run(2500)
        expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/at most \$10\.00/) })
        expect(created).toEqual([])
    })

    it("won't refund a disputed payment", async () => {
        charge.disputed = true
        const res = await run(5000)
        expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/dispute/) })
        expect(created).toEqual([])
    })

    it('stops when the Stripe balance is too low', async () => {
        balanceCents = 1000
        const res = await run(5000)
        expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/balance/) })
        expect(created).toEqual([])
    })
})
