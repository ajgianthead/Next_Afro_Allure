import { describe, expect, it } from 'vitest'
import { PLATFORM_FEE_LABEL, calculateApplicationFee, calculatePlatformFee, estimateStripeProcessingFee } from './fees'

describe('fees', () => {
    it('charges 3.9% + 30¢ on every plan', () => {
        expect(calculatePlatformFee(10000)).toBe(420)
        expect(calculatePlatformFee(8000)).toBe(342)
        expect(PLATFORM_FEE_LABEL).toBe('3.9% + 30¢')
    })

    it('keeps about 1% after Stripe processing', () => {
        expect(calculatePlatformFee(10000) - estimateStripeProcessingFee(10000)).toBe(100)
    })

    it('takes no fee on the tip part of a charge', () => {
        expect(calculateApplicationFee(12000, 2000)).toBe(420)
        expect(calculateApplicationFee(10000, 0)).toBe(calculateApplicationFee(10000))
    })

    it('ignores bad tip values', () => {
        expect(calculateApplicationFee(8000, -500)).toBe(342)
        expect(calculateApplicationFee(8000, 999999)).toBe(0)
    })

    it('never exceeds the charge', () => {
        expect(calculateApplicationFee(25)).toBe(25)
        expect(calculateApplicationFee(0)).toBe(0)
    })
})
