import { describe, expect, it } from 'vitest'
import {
    FREE_FEE_LABEL, STRIPE_PROCESSING_LABEL, calculateApplicationFee, calculateFreeTierFee, estimateStripeProcessingFee, feeTierFor,
} from './fees'

describe('fee tiers', () => {
    it('Pro only with a Growth plan and a live subscription', () => {
        expect(feeTierFor({ plan_type: 'GROWTH', subscription_status: 'active' })).toBe('PRO')
        expect(feeTierFor({ plan_type: 'GROWTH', subscription_status: 'trialing' })).toBe('PRO')
        expect(feeTierFor({ plan_type: 'GROWTH', subscription_status: 'complimentary' })).toBe('PRO')
        expect(feeTierFor({ plan_type: 'GROWTH', subscription_status: 'lifetime' })).toBe('PRO')
        expect(feeTierFor({ plan_type: 'STARTER', subscription_status: 'lifetime' })).toBe('FREE')
        expect(feeTierFor({ plan_type: 'GROWTH', subscription_status: 'past_due' })).toBe('FREE')
        expect(feeTierFor({ plan_type: 'GROWTH', subscription_status: null })).toBe('FREE')
        expect(feeTierFor({ plan_type: 'STARTER', subscription_status: 'active' })).toBe('FREE')
        expect(feeTierFor(null)).toBe('FREE')
    })
})

describe('fees', () => {
    it('Free tier: 3.9% + 30¢; AfroAllure keeps ~1% after Stripe', () => {
        expect(calculateApplicationFee(10000, 'FREE')).toBe(420)
        expect(calculateFreeTierFee(10000) - estimateStripeProcessingFee(10000)).toBe(100)
        expect(FREE_FEE_LABEL).toBe('3.9% + 30¢')
    })

    it('Pro tier: Stripe processing at cost, no markup', () => {
        expect(calculateApplicationFee(10000, 'PRO')).toBe(320)
        expect(calculateApplicationFee(10000, 'PRO')).toBe(estimateStripeProcessingFee(10000))
        expect(STRIPE_PROCESSING_LABEL).toBe('2.9% + $0.30')
    })

    it('tips: no platform fee; Pro still passes processing on the whole charge', () => {
        expect(calculateApplicationFee(12000, 'FREE', 2000)).toBe(420)
        expect(calculateApplicationFee(12000, 'PRO', 2000)).toBe(378)
    })

    it('ignores bad tip values and never exceeds the charge', () => {
        expect(calculateApplicationFee(8000, 'FREE', -500)).toBe(342)
        expect(calculateApplicationFee(8000, 'FREE', 999999)).toBe(0)
        expect(calculateApplicationFee(25, 'FREE')).toBe(25)
        expect(calculateApplicationFee(25, 'PRO')).toBe(25)
        expect(calculateApplicationFee(0, 'PRO')).toBe(0)
    })
})
