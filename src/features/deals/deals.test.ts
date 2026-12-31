import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { bestDeal, dealApplies, dealConditionsText, dealDiscountCents, dealFromRow, dealProblem, listingDeal, publicDeals, type Deal } from './deals'
import { cardFeesCents, parseProcessingFee, processingFeeCents, showsAllInPrices } from './processingFee'
import { bookingPrice } from './bookingPrice'

const S1 = '11111111-1111-1111-1111-111111111111'
const S2 = '22222222-2222-2222-2222-222222222222'
const C1 = '33333333-3333-3333-3333-333333333333'
const deal = (over: Record<string, unknown> = {}): Deal => dealFromRow({ id: 'd', name: 'Deal', kind: 'percent', value: 20, target: { type: 'all' }, ...over })
const zone = 'America/New_York'
const at = (iso: string) => DateTime.fromISO(iso, { zone })
const base = { serviceId: S1, today: '2027-01-05', growth: true }

describe('deals', () => {
    it('takes percent or dollars off, never more than the price', () => {
        expect(dealDiscountCents({ kind: 'percent', value: 20 }, 10000)).toBe(2000)
        expect(dealDiscountCents({ kind: 'amount', value: 1500 }, 10000)).toBe(1500)
        expect(dealDiscountCents({ kind: 'amount', value: 15000 }, 10000)).toBe(10000)
    })

    it('targets services, a category or options', () => {
        expect(dealApplies(deal({ target: { type: 'services', serviceIds: [S2] } }), base)).toBe(false)
        expect(dealApplies(deal({ target: { type: 'services', serviceIds: [S1] } }), base)).toBe(true)
        expect(dealApplies(deal({ target: { type: 'category', categoryIds: [C1] } }), { ...base, categoryId: C1 })).toBe(true)
        expect(dealApplies(deal({ target: { type: 'category', categoryIds: [C1] } }), { ...base, categoryId: null })).toBe(false)
        const opt = deal({ target: { type: 'options', serviceId: S1, keys: ['a|b'] } })
        expect(dealApplies(opt, { ...base, optionKey: 'a|b' })).toBe(true)
        expect(dealApplies(opt, { ...base, optionKey: 'a|c' })).toBe(false)
    })

    it('runs on appointment dates and is over after its last day', () => {
        const d = deal({ starts_on: '2027-01-10', ends_on: '2027-01-12' })
        expect(dealApplies(d, { ...base, start: at('2027-01-09T10:00') })).toBe(false)
        expect(dealApplies(d, { ...base, start: at('2027-01-12T18:00') })).toBe(true)
        expect(dealApplies(d, { ...base, today: '2027-01-13' })).toBe(false)
    })

    it('Growth rules: codes, new clients, days, times, limits', () => {
        const code = deal({ code: 'new year' })
        expect(code.code).toBe('NEWYEAR')
        expect(dealApplies(code, base)).toBe(false)
        expect(dealApplies(code, { ...base, code: 'newyear' })).toBe(true)
        expect(dealApplies(code, { ...base, code: 'newyear', growth: false })).toBe(false)
        const fresh = deal({ new_clients_only: true })
        expect(dealApplies(fresh, { ...base, isNewClient: null })).toBe(false)
        expect(dealApplies(fresh, { ...base, isNewClient: true })).toBe(true)
        const tueMorning = deal({ days: [2], from_time: '09:00', to_time: '12:00' })
        expect(dealApplies(tueMorning, { ...base, start: at('2027-01-05T10:00') })).toBe(true) // Tuesday
        expect(dealApplies(tueMorning, { ...base, start: at('2027-01-05T12:00') })).toBe(false)
        expect(dealApplies(tueMorning, { ...base, start: at('2027-01-06T10:00') })).toBe(false)
        expect(dealApplies(deal({ max_uses: 2, uses: 2 }), base)).toBe(false)
        expect(dealProblem(deal({ code: 'ABC' }), false)).toMatch(/Growth/)
        expect(dealProblem(deal({ code: 'ABC' }), true)).toBeNull()
    })

    it('picks the deal that saves the most', () => {
        const best = bestDeal([deal({ id: 'a', value: 10 }), deal({ id: 'b', kind: 'amount', value: 2500 })], base, 10000)
        expect(best?.deal.id).toBe('b')
        expect(best?.cents).toBe(2500)
    })

    it('keeps code deals off public pages and describes conditions', () => {
        const list = publicDeals([deal({ id: 'a', code: 'SECRET' }), deal({ id: 'b' }), deal({ id: 'c', ends_on: '2027-01-01' })], { today: '2027-01-05', growth: true })
        expect(list.map(d => d.id)).toEqual(['b'])
        expect(dealConditionsText(deal({ new_clients_only: true, days: [2, 3, 4], from_time: '10:00', to_time: '14:00', ends_on: '2027-01-10' })))
            .toBe('New clients · Tue–Thu · 10am–2pm · until Jan 10')
    })

    it('badges listings; option deals do not strike the from price', () => {
        const l = listingDeal([deal({ target: { type: 'options', serviceId: S1, keys: ['a|b'] } })], { id: S1 }, 10000, '2027-01-05', true)
        expect(l?.partial).toBe(true)
        expect(l?.priceCents).toBe(10000)
        const all = listingDeal([deal()], { id: S1 }, 10000, '2027-01-05', true)
        expect(all?.priceCents).toBe(8000)
    })
})

describe('processing fee', () => {
    it('is off by default and capped at real card fees', () => {
        expect(processingFeeCents(parseProcessingFee(null), 10000, 'FREE')).toBe(0)
        // Grossed up: 3.9% + 30¢ on $100 → the business keeps $100.
        const cover = cardFeesCents(10000, 'FREE')
        expect(Math.round((10000 + cover) * 0.039 + 30)).toBeLessThanOrEqual(cover + 1)
        expect(processingFeeCents({ mode: 'cover', percent: 3, flatCents: 0 }, 10000, 'PRO')).toBe(cardFeesCents(10000, 'PRO'))
        expect(processingFeeCents({ mode: 'percent', percent: 3, flatCents: 0 }, 10000, 'FREE')).toBe(300)
        expect(processingFeeCents({ mode: 'flat', percent: 3, flatCents: 5000 }, 10000, 'PRO')).toBe(cardFeesCents(10000, 'PRO'))
    })
    it('shows all-in prices in California', () => {
        expect(showsAllInPrices('CA')).toBe(true)
        expect(showsAllInPrices('California')).toBe(true)
        expect(showsAllInPrices('FL')).toBe(false)
    })
})

describe('bookingPrice', () => {
    const input = {
        styleCents: 10000, totalCents: 12000, serviceId: S1, today: '2027-01-05', growth: true,
        fee: parseProcessingFee({ mode: 'percent', percent: 3 }), tier: 'PRO' as const,
        deposit: { enabled: true, settings: { type: 'percent', value: 50 } },
    }
    it('takes the deal off the service price, adds the fee, and the % deposit follows the open deal', () => {
        const p = bookingPrice({ ...input, deals: [deal({ value: 20 })] })
        expect(p.dealCents).toBe(2000)
        expect(p.subtotalCents).toBe(10000)
        expect(p.feeCents).toBe(300)
        expect(p.totalCents).toBe(10300)
        expect(p.depositCents).toBe(5000)
    })
    it('a code deal lowers the balance, not the deposit; flat deposits stay flat', () => {
        const deals = [deal({ id: 'code', value: 50, code: 'HALF' })]
        const p = bookingPrice({ ...input, deals }, { code: 'half' })
        expect(p.dealCents).toBe(5000)
        expect(p.depositCents).toBe(6000)
        const flat = bookingPrice({ ...input, deals: [deal()], deposit: { enabled: true, settings: { type: 'flat', value: 25 } } })
        expect(flat.depositCents).toBe(2500)
    })
})
