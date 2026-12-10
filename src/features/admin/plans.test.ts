import { describe, expect, it } from 'vitest'
import { daysFromNow, describePlan, planChoiceProblem, planFields } from './plans'
import { feeTierFor } from '@/lib/fees'

const NOW = new Date('2026-12-10T12:00:00Z')

describe('admin plan choices', () => {
    it('needs a future end date for free Growth', () => {
        expect(planChoiceProblem({ kind: 'growth_free', until: '2026-12-09' }, NOW)).toMatch(/future/)
        expect(planChoiceProblem({ kind: 'growth_free', until: 'nope' }, NOW)).toMatch(/date/)
        expect(planChoiceProblem({ kind: 'growth_free', until: '2027-01-09' }, NOW)).toBeNull()
    })

    it('needs a reason for lifetime access', () => {
        expect(planChoiceProblem({ kind: 'lifetime', reason: '  ' }, NOW)).toMatch(/reason/)
        expect(planChoiceProblem({ kind: 'lifetime', reason: 'Content partner' }, NOW)).toBeNull()
    })

    it('lifetime is Growth with SMS and the processing-only fee', () => {
        const f = planFields({ kind: 'lifetime', reason: ' Content partner ' }, NOW)
        expect(f).toMatchObject({ plan_type: 'GROWTH', subscription_status: 'lifetime', sms_enabled: true, lifetime_reason: 'Content partner', complimentary_until: null })
        expect(feeTierFor(f as any)).toBe('PRO')
    })

    it('free Growth ends at the end of the chosen day and pays no platform fee meanwhile', () => {
        const f = planFields({ kind: 'growth_free', until: '2027-01-09' }, NOW)
        expect(f).toMatchObject({ plan_type: 'GROWTH', subscription_status: 'complimentary', complimentary_until: '2027-01-09T23:59:59.000Z' })
        expect(feeTierFor(f as any)).toBe('PRO')
    })

    it('Starter clears Growth, lifetime and SMS', () => {
        const f = planFields({ kind: 'starter' }, NOW)
        expect(f).toMatchObject({ plan_type: 'STARTER', subscription_status: null, lifetime_granted_at: null, sms_enabled: false })
        expect(feeTierFor(f as any)).toBe('FREE')
    })

    it('describes plans for the admin', () => {
        expect(describePlan({ subscription_status: 'lifetime' })).toBe('Creator · lifetime')
        expect(describePlan({ subscription_status: null })).toBe('Starter')
        expect(daysFromNow(30, NOW)).toBe('2027-01-09')
    })
})
