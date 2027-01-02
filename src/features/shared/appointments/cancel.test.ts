import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DateTime } from 'luxon'

// The stored appointment and policy, and whether the action got as far as cancelling it.
let storedStart = ''
let refundPolicy: unknown = null
let cancelled = false
let settled: string[] = []

vi.mock('@/app/utils/supabase/admin', () => ({
    createAdminClient: () => ({
        from: (table: string) => {
            const chain: any = {
                select: () => chain,
                eq: () => chain,
                neq: () => chain,
                update: () => { cancelled = true; return chain },
                insert: async () => ({ error: null }),
                maybeSingle: async () => {
                    if (table === 'business_policies') return { data: { cancel_day_limit: 3, refund_policy: refundPolicy } }
                    return { data: { status: 'CONFIRMED', policy_id: 'p1', start: storedStart, paid_deposit: true, deposit_charge_id: 'pi_dep', deposit_price: 5000, refunded_amount: 0 } }
                },
                then: (resolve: any) => {
                    if (cancelled) throw new Error('stop after the cancel (side effects not under test)')
                    return resolve({ data: [], error: null })
                },
            }
            return chain
        },
    }),
}))
vi.mock('@/lib/stripe/stripeClient', () => ({ stripe: {} }))
vi.mock('@/features/refunds/server/domain', () => ({ refundCore: async () => ({ ok: true }) }))
vi.mock('@/features/refunds/server/cancellation', async (orig) => ({
    ...(await orig() as object),
    settleCancellation: async (id: string) => { settled.push(id); return null },
}))
vi.mock('@/lib/appointmentEmails/AppointmentEmails', () => ({ AppointmentEmails: {}, formatBusinessAddress: () => '' }))
vi.mock('@/features/shared/appointments/AppointmentReminders', () => ({ AppointmentReminders: { cancelAll: async () => {} } }))
vi.mock('@/features/shared/appointments/confirmation', () => ({ scheduleAndStoreReminders: async () => {}, sendConfirmationTexts: async () => {} }))
vi.mock('@/features/waitlist/server/notify', () => ({ notifyWaitlistOfOpening: async () => {} }))
vi.mock('../../../../lib/analytics', () => ({ trackAppointmentBooked: async () => {}, trackAppointmentCancelled: async () => {} }))

const { cancelClientAppointmentAction, getCancellationPreviewAction } = await import('./actions')

describe('client cancellation without a refund policy (cancel-by limit)', () => {
    beforeEach(() => { cancelled = false; refundPolicy = null; settled = [] })

    it('uses the stored time, not the one the browser sends', async () => {
        storedStart = DateTime.now().plus({ days: 1 }).toISO()!
        const faked = DateTime.now().plus({ months: 6 }).toISO()!
        const res = await cancelClientAppointmentAction('a1', faked, faked, [])
        expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/not allowed within 3 days/) })
        expect(cancelled).toBe(false)
    })

    it('still lets a client cancel outside the limit', async () => {
        storedStart = DateTime.now().plus({ days: 10 }).toISO()!
        await cancelClientAppointmentAction('a1', storedStart, storedStart, []).catch(() => {})
        expect(cancelled).toBe(true)
    })
})

describe('client cancellation with a refund policy', () => {
    beforeEach(() => { cancelled = false; settled = [] })

    it('never blocks: the policy decides the money instead', async () => {
        refundPolicy = { preset: 'standard', tiers: [{ hours: 48, percent: 100 }] }
        storedStart = DateTime.now().plus({ hours: 5 }).toISO()!
        const preview = await getCancellationPreviewAction('a1')
        expect(preview.blocked).toBeNull()
        expect(preview.refundCents).toBe(0)
        expect(preview.keptCents).toBe(5000)
        expect(preview.explanation).toMatch(/less than 2 days/)
        await cancelClientAppointmentAction('a1', storedStart, storedStart, []).catch(() => {})
        expect(cancelled).toBe(true)
    })

    it('previews a full refund with enough notice', async () => {
        refundPolicy = { preset: 'standard', tiers: [{ hours: 48, percent: 100 }] }
        storedStart = DateTime.now().plus({ days: 5 }).toISO()!
        const preview = await getCancellationPreviewAction('a1')
        expect(preview).toMatchObject({ refundCents: 5000, payout: 'cash' })
        expect(preview.explanation).toMatch(/\$50 back to your card/)
    })
})
