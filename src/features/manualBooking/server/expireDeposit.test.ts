import { beforeEach, describe, expect, it, vi } from 'vitest'
import { expireUnpaidDeposit, isUnpaidDeposit } from './expireDeposit'

vi.mock('../../../../emails/appointment-cancelled', () => ({ default: () => null }))
vi.mock('../../../../emails/cancelled-appointment', () => ({ default: () => null }))

let appt: any
let updates: any[]
let piStatus: string
let cancelledPIs: string[]
let sent: string[]

function supabase() {
    return {
        from(table: string) {
            const q: any = { filters: {} as Record<string, unknown>, patch: null as any }
            q.select = () => q
            q.eq = (k: string, v: unknown) => { q.filters[k] = v; return q }
            q.update = (patch: any) => { q.patch = patch; return q }
            q.maybeSingle = async () => {
                if (table === 'appointments') return { data: appt }
                return { data: { business_id: 'b1', business_name: 'Kayla Braids', email: 'kayla@example.com', stripe_acc_id: 'acct_1', account_settings: {} } }
            }
            q.then = (resolve: any) => {
                // update(...).eq(...).eq(...).select(...)
                if (q.patch && appt && q.filters.status === appt.status) {
                    updates.push(q.patch)
                    appt = { ...appt, ...q.patch }
                    return resolve({ data: [{ id: appt.id }] })
                }
                return resolve({ data: [] })
            }
            return q
        },
    } as any
}

const stripe = {
    paymentIntents: {
        retrieve: async (id: string) => ({ id, status: piStatus }),
        cancel: async (id: string) => { cancelledPIs.push(id); return {} },
    },
} as any
const resend = { emails: { send: async ({ to }: { to: string }) => { sent.push(to); return {} } } } as any

beforeEach(() => {
    appt = {
        id: 'a1', status: 'PENDING', require_deposit: true, paid_deposit: false, deposit_charge_id: 'pi_1',
        business: 'b1', start: '2026-12-10T15:00:00Z', end: '2026-12-10T18:00:00Z',
        client_metadata: { firstName: 'Bri', lastName: 'M', email: 'bri@example.com' }, service_data: { name: 'Knotless' },
    }
    updates = []
    piStatus = 'requires_payment_method'
    cancelledPIs = []
    sent = []
})

const run = () => expireUnpaidDeposit({ supabase: supabase(), stripe, resend }, 'a1')

describe('isUnpaidDeposit', () => {
    it('only matches pending appointments still waiting on a deposit', () => {
        expect(isUnpaidDeposit({ status: 'PENDING', require_deposit: true, paid_deposit: false })).toBe(true)
        expect(isUnpaidDeposit({ status: 'CONFIRMED', require_deposit: true, paid_deposit: true })).toBe(false)
        expect(isUnpaidDeposit({ status: 'PENDING', require_deposit: false, paid_deposit: false })).toBe(false)
        expect(isUnpaidDeposit(null)).toBe(false)
    })
})

describe('expireUnpaidDeposit', () => {
    it('cancels an unpaid appointment, its payment, and emails both sides', async () => {
        expect(await run()).toBe('cancelled')
        expect(updates).toEqual([{ status: 'CANCELLED' }])
        expect(cancelledPIs).toEqual(['pi_1'])
        expect(sent.sort()).toEqual(['bri@example.com', 'kayla@example.com'])
    })

    it('leaves a confirmed appointment alone', async () => {
        appt.status = 'CONFIRMED'
        appt.paid_deposit = true
        expect(await run()).toBe('not-pending')
        expect(updates).toHaveLength(0)
        expect(sent).toHaveLength(0)
    })

    it('leaves the spot held while a payment is going through', async () => {
        piStatus = 'processing'
        expect(await run()).toBe('payment-in-progress')
        expect(updates).toHaveLength(0)
    })

    it('handles a deleted appointment', async () => {
        appt = null
        expect(await run()).toBe('missing')
    })
})
