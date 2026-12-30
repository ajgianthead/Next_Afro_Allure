import { describe, expect, it } from 'vitest'
import { cancellationOutcome, parseRefundPolicy, policyLines, presetPolicy, refundPolicyProblem, type RefundPolicy } from './policy'

const START = '2027-03-10T15:00:00.000Z'
const before = (hours: number) => new Date(Date.parse(START) - hours * 3_600_000).toISOString()
const cancel = (p: RefundPolicy, hours: number, paid = 5000, by: 'client' | 'business' = 'client', price = 20000) =>
    cancellationOutcome(p, { startISO: START, cancelledAtISO: before(hours), paidCents: paid, servicePriceCents: price, by })

describe('presets', () => {
    it('non-refundable keeps the deposit whenever the client cancels', () => {
        const o = cancel(presetPolicy('nonrefundable'), 500)
        expect(o.refundCents).toBe(0)
        expect(o.keptCents).toBe(5000)
        expect(o.explanation).toMatch(/non-refundable/)
    })
    it('standard refunds in full at exactly 48 hours, keeps it one minute later', () => {
        expect(cancel(presetPolicy('standard'), 48).refundCents).toBe(5000)
        expect(cancel(presetPolicy('standard'), 48 - 1 / 60).refundCents).toBe(0)
    })
    it('flexible refunds 24 hours ahead', () => {
        expect(cancel(presetPolicy('flexible'), 30).refundCents).toBe(5000)
        expect(cancel(presetPolicy('flexible'), 10).refundCents).toBe(0)
    })
    it('tiered pays 100%, then 50%, then nothing', () => {
        const p = presetPolicy('tiered')
        expect(cancel(p, 200).refundCents).toBe(5000)
        expect(cancel(p, 100).refundCents).toBe(2500)
        expect(cancel(p, 100).explanation).toMatch(/50%/)
        expect(cancel(p, 71).refundCents).toBe(0)
    })
    it('credit pays as credit', () => {
        const o = cancel(presetPolicy('credit'), 72)
        expect(o.payout).toBe('credit')
        expect(o.refundCents).toBe(5000)
        expect(o.explanation).toMatch(/credit/)
    })
})

describe('fees', () => {
    it('keeps a flat or percent processing fee, never more than the refund', () => {
        const flat = { ...presetPolicy('standard'), keepFee: { kind: 'flat' as const, value: 300 } }
        expect(cancel(flat, 72)).toMatchObject({ refundCents: 4700, feeKeptCents: 300, keptCents: 300 })
        const pct = { ...presetPolicy('standard'), keepFee: { kind: 'percent' as const, value: 3 } }
        expect(cancel(pct, 72)).toMatchObject({ refundCents: 4850, feeKeptCents: 150 })
        expect(cancel({ ...flat, keepFee: { kind: 'flat', value: 9000 } }, 72).refundCents).toBe(0)
    })
    it('charges a late cancellation fee only inside the last window', () => {
        const p = { ...presetPolicy('standard'), lateCancelPercent: 50 }
        expect(cancel(p, 72).lateFeeCents).toBe(0)
        expect(cancel(p, 10).lateFeeCents).toBe(10000)
        expect(cancel(p, 10, 0).explanation).toMatch(/\$100 late cancellation fee/)
    })
})

describe('the business cancels', () => {
    it('always refunds everything, with no fees', () => {
        const p = { ...presetPolicy('nonrefundable'), keepFee: { kind: 'flat' as const, value: 300 }, lateCancelPercent: 50 }
        expect(cancel(p, 1, 5000, 'business')).toMatchObject({ refundCents: 5000, feeKeptCents: 0, lateFeeCents: 0, payout: 'cash' })
    })
})

describe('saved policies', () => {
    it('reads saved policies safely and sorts windows', () => {
        expect(parseRefundPolicy(null)).toBeNull()
        const p = parseRefundPolicy({ tiers: [{ hours: 24, percent: 50 }, { hours: 168, percent: 100 }, { hours: 0, percent: 10 }], keepFee: { kind: 'percent', value: 99 }, payout: 'x' })!
        expect(p.tiers).toEqual([{ hours: 168, percent: 100 }, { hours: 24, percent: 50 }])
        expect(p.keepFee).toEqual({ kind: 'percent', value: 0 })
        expect(p.payout).toBe('cash')
    })
    it('refuses windows that give more back for less notice, and Growth options on Starter', () => {
        expect(refundPolicyProblem({ ...presetPolicy('standard'), tiers: [{ hours: 48, percent: 50 }, { hours: 24, percent: 100 }] }, 'GROWTH')).toMatch(/more money back/)
        expect(refundPolicyProblem(presetPolicy('tiered'), 'STARTER')).toMatch(/Growth/)
        expect(refundPolicyProblem(presetPolicy('tiered'), 'GROWTH')).toBeNull()
        expect(refundPolicyProblem(presetPolicy('standard'), 'STARTER')).toBeNull()
    })
})

describe('policy lines for clients', () => {
    it('describes the policy in plain words', () => {
        const lines = policyLines(presetPolicy('tiered'), 5000)
        expect(lines[0]).toBe('Cancel at least 7 days before: all of your deposit back to your card.')
        expect(lines[1]).toBe('Cancel at least 3 days before: 50% of your deposit back.')
        expect(lines).toContain('If the business cancels, you get everything back.')
        expect(policyLines(presetPolicy('nonrefundable'), 5000)[0]).toBe('Deposits ($50) are non-refundable.')
    })
})
