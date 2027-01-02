import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bearerToken } from '@/app/utils/supabase/bearer'
import { accountFor } from './account'
import { actionsFor, appointmentSummary, readRange } from './appointments'

const appt = (over: object = {}) => ({
    id: 'a', start: '2027-02-01T15:00:00Z', end: '2027-02-01T17:00:00Z', status: 'CONFIRMED', amount_due: 12000, deposit_price: 3000,
    paid_deposit: false, substraction: false, service_paid: false, require_deposit: false, refund_status: 'NONE', deposit_charge_id: null,
    client_metadata: { firstName: 'Maya', lastName: 'R', email: 'm@example.com', phoneNumber: '555' }, service_data: { name: 'Braids' }, ...over,
}) as any

describe('app token', () => {
    it('reads only sign-in tokens', () => {
        expect(bearerToken('Bearer aa.bb-1.cc_2')).toBe('aa.bb-1.cc_2')
        for (const no of [null, '', 'Bearer sk_test_123', 'Basic aa.bb.cc', 'Bearer aa.bb.cc dd']) expect(bearerToken(no)).toBeNull()
    })
})

describe('what the app may do with an appointment', () => {
    it('follows the status, and offers payments only to those set up for them', () => {
        expect(actionsFor(appt(), true)).toEqual(['deposit-paid', 'payment-link', 'payment-qr', 'complete', 'reschedule', 'cancel'])
        expect(actionsFor(appt(), false)).toEqual(['deposit-paid', 'complete', 'reschedule', 'cancel'])
        // End of appointment pay turned off: no link or QR, refunds still work.
        expect(actionsFor(appt(), true, false)).toEqual(['deposit-paid', 'complete', 'reschedule', 'cancel'])
        expect(actionsFor(appt({ status: 'INCOMPLETE' }), true)).toEqual(['deposit-paid', 'payment-link', 'complete', 'no-show'])
        expect(actionsFor(appt({ status: 'PENDING' }), true)).toEqual(['confirm', 'deposit-paid'])
        expect(actionsFor(appt({ status: 'PENDING', require_deposit: true }), true)).toEqual(['send-confirmation', 'deposit-paid'])
        expect(actionsFor(appt({ status: 'CANCELLED' }), true)).toEqual([])
    })
    it('a booking request can only be answered', () => {
        expect(actionsFor(appt({ status: 'PENDING', approval_expires_at: '2027-01-31T00:00:00Z' }), true)).toEqual(['accept', 'decline'])
    })
    it('a refund needs an online payment that isn’t fully refunded', () => {
        const paid = { status: 'COMPLETED', service_paid: true, service_paid_type: 'PLATFORM', service_charge_id: 'ch' }
        expect(actionsFor(appt(paid), true)).toEqual(['refund'])
        expect(actionsFor(appt(paid), true, false)).toEqual(['refund'])
        expect(actionsFor(appt({ ...paid, refund_status: 'FULL' }), true)).toEqual([])
        expect(actionsFor(appt({ ...paid, service_paid_type: 'CASH' }), true)).toEqual([])
    })
    it('lists leave out contact details', () => {
        expect(JSON.stringify(appointmentSummary(appt()))).not.toMatch(/example\.com|555/)
        expect(appointmentSummary(appt({ paid_deposit: true })).balanceCents).toBe(9000)
    })
})

describe('date range', () => {
    it('needs two dates in order, and not too many days', () => {
        expect(readRange('2027-01-01', '2027-01-08')).toEqual({ from: '2027-01-01T00:00:00.000Z', to: '2027-01-08T00:00:00.000Z' })
        for (const [a, b] of [[null, '2027-01-01'], ['2027-01-02', '2027-01-01'], ['2027-01-01', '2027-12-01']]) expect(readRange(a, b)).toHaveProperty('problem')
    })
})

describe('account', () => {
    const biz = (over = {}) => ({ business_id: 'b', business_name: 'B', url_name: 'b', plan_type: 'STARTER', completed_stripe_onboarding: false, account_settings: {}, ...over }) as any
    it('turns features on by plan and setup, and never mentions the plan', () => {
        expect(accountFor(biz(), 'x@y.z', true).features).toEqual({ payments: false, analytics: false, loyalty: false, deposits: false })
        const growth = accountFor(biz({ plan_type: 'GROWTH', completed_stripe_onboarding: true }), 'x@y.z', true)
        expect(growth.features).toEqual({ payments: true, analytics: true, loyalty: true, deposits: true })
        expect(JSON.stringify(growth)).not.toMatch(/growth|starter|plan/i)
    })
})

// ─── One-time requests ──────────────────────────────────────────────────────

let token: string | null = 'aa.bb.cc'
const rows = new Map<string, any>()
vi.mock('@/app/utils/supabase/server', () => ({
    createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: 'u', email: 'u@example.com' } } }) },
        from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { business_id: 'b' }, error: null }) }) }) }),
    }),
}))
vi.mock('@/app/utils/supabase/admin', () => ({
    createAdminClient: () => ({
        from: () => ({
            insert: async (r: any) => rows.has(r.key) ? { error: { code: '23505' } } : (rows.set(r.key, { ...r, created_at: new Date().toISOString() }), { error: null }),
            select: () => ({ eq: () => ({ eq: (_: string, key: string) => ({ maybeSingle: async () => ({ data: rows.get(key) }) }) }) }),
            update: (u: any) => ({ eq: () => ({ eq: async (_: string, key: string) => (Object.assign(rows.get(key), u), { error: null }) }) }),
            delete: () => ({ eq: () => ({ lt: async () => ({}) }) }),
        }),
    }),
}))
const { mobileRoute, MobileError } = await import('./server/route')

describe('app requests', () => {
    let runs = 0
    const route = mobileRoute(async ({ body }) => { runs++; if (body.bad) throw new MobileError('Nope.'); return { run: runs } }, { onceOnly: true })
    const call = (key: string | null, body: object = {}, path = '/x') => route(new Request(`http://t${path}`, {
        method: 'POST', body: JSON.stringify(body),
        headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(key ? { 'idempotency-key': key } : {}) },
    }), { params: Promise.resolve({}) })
    const KEY = '0123456789abcdef'
    beforeEach(() => { runs = 0; rows.clear(); token = 'aa.bb.cc' })

    it('a double tap runs once and gets the same answer', async () => {
        expect(await (await call(KEY)).json()).toEqual({ data: { run: 1 } })
        expect(await (await call(KEY)).json()).toEqual({ data: { run: 1 } })
        expect(await (await call(KEY + '2')).json()).toEqual({ data: { run: 2 } })
    })
    it('doesn’t run again while the first is running, or after it was cut off', async () => {
        rows.set(KEY, { key: KEY, request: 'POST /x', status: null, created_at: new Date().toISOString() })
        expect((await (await call(KEY)).json()).error.code).toBe('in_progress')
        rows.get(KEY).created_at = '2026-01-01T00:00:00Z'
        expect((await (await call(KEY)).json()).error.code).toBe('unknown')
        expect(runs).toBe(0)
    })
    it('needs an id, and one id can’t be used for two things', async () => {
        expect((await call(null)).status).toBe(400)
        await call(KEY)
        expect((await (await call(KEY, {}, '/y')).json()).error.code).toBe('key_reused')
        expect(runs).toBe(1)
    })
    it('shows its own messages and refuses anyone without the app’s token', async () => {
        const res = await call(KEY, { bad: true })
        expect([res.status, (await res.json()).error.message]).toEqual([422, 'Nope.'])
        token = null
        expect((await call(KEY + '3')).status).toBe(401)
    })
})
