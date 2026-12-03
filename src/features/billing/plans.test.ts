import { describe, expect, it } from 'vitest'
import {
    dollars, YEARLY_FREE_MONTHS, YEARLY_FULL_PRICE_CENTS, YEARLY_SAVINGS_CENTS, YEARLY_SAVINGS_PERCENT, yearlyPerMonth,
} from './plans'

describe('Growth plan pricing', () => {
    it('yearly saves $70 against $420 of monthly billing — 16.7%, shown as 17%, two months free', () => {
        expect(YEARLY_FULL_PRICE_CENTS).toBe(42000)
        expect(YEARLY_SAVINGS_CENTS).toBe(7000)
        expect(YEARLY_SAVINGS_PERCENT).toBe(17)
        expect(YEARLY_FREE_MONTHS).toBe(2)
    })
    it('formats prices', () => {
        expect(dollars(3500)).toBe('$35')
        expect(dollars(35000)).toBe('$350')
        expect(yearlyPerMonth()).toBe('$29.17')
    })
})
