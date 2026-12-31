import { describe, expect, it } from 'vitest'
import { agreedLateCancelFee, bookingTerms, consentRecord, missingAgreement, parseAgreementSettings } from './agreements'
import { presetPolicy } from '@/features/refunds/policy'

const row = (over: Record<string, unknown> = {}) => ({
    refund_policy: { ...presetPolicy('standard'), lateCancelPercent: 50 },
    agreements: null,
    no_show_fee: { enabled: true, type: 'flat', value: 40 },
    ...over,
})

describe('booking agreements', () => {
    it('asks for the policy, card, terms and age by default; photo consent is off', () => {
        const t = bookingTerms(row(), { businessName: 'Braids by Kayla', totalCents: 20000, depositCents: 5000 })
        expect(t.items.map(i => i.key)).toEqual(['policy', 'price', 'card', 'terms', 'age'])
        expect(t.items.every(i => i.required)).toBe(true)
        expect(t.cardSaved).toBe(true)
        expect(t.lateCancelFeeCents).toBe(10000)
        const card = t.items.find(i => i.key === 'card')!
        expect(card.text).toMatch(/\$40 no-show fee/)
        expect(card.text).toMatch(/\$100 late cancellation fee \(50% of the service price\) if I cancel less than 2 days before/)
    })

    it('has no card item without fees, and none when Stripe is not set up', () => {
        const noFees = bookingTerms(row({ refund_policy: presetPolicy('standard'), no_show_fee: null }), { businessName: 'B', totalCents: 20000, depositCents: null })
        expect(noFees.cardSaved).toBe(false)
        expect(noFees.items.some(i => i.key === 'card')).toBe(false)
        const noStripe = bookingTerms(row(), { businessName: 'B', totalCents: 20000, depositCents: null, stripeReady: false })
        expect(noStripe.cardSaved).toBe(false)
    })

    it('adds the waiver (required) and photo consent (optional) when the business turns them on', () => {
        const t = bookingTerms(row({ agreements: { requireAge: false, photoConsent: true, waiver: { enabled: true, title: 'Chemical waiver', text: 'I have no allergies.\nI did a patch test.' } } }),
            { businessName: 'B', totalCents: 20000, depositCents: null })
        expect(t.items.map(i => i.key)).toEqual(['policy', 'price', 'card', 'terms', 'waiver', 'photo'])
        expect(t.items.find(i => i.key === 'waiver')!.details).toEqual(['I have no allergies.', 'I did a patch test.'])
        expect(t.items.find(i => i.key === 'photo')!.required).toBe(false)
        expect(missingAgreement(t.items, ['policy', 'price', 'card', 'terms', 'waiver'])).toBeNull()
        expect(missingAgreement(t.items, ['policy', 'price', 'card', 'terms'])?.key).toBe('waiver')
    })

    it('asks clients to agree to price changes by default, in the business’s words when set', () => {
        const d = bookingTerms(row({ agreements: null }), { businessName: 'Braids by Kayla', totalCents: 20000, depositCents: null })
        expect(d.items.find(i => i.key === 'price')!.text).toMatch(/Braids by Kayla will tell me before doing the work/)
        const own = bookingTerms(row({ agreements: { priceChange: { enabled: true, text: 'Extra length is $20 more; {business} confirms first.' } } }), { businessName: 'Kayla', totalCents: 20000, depositCents: null })
        expect(own.items.find(i => i.key === 'price')!.text).toBe('Extra length is $20 more; Kayla confirms first.')
        const off = bookingTerms(row({ agreements: { priceChange: { enabled: false } } }), { businessName: 'K', totalCents: 20000, depositCents: null })
        expect(off.items.some(i => i.key === 'price')).toBe(false)
    })

    it('ignores a waiver without text', () => {
        expect(parseAgreementSettings({ waiver: { enabled: true, text: '  ' } }).waiver.enabled).toBe(false)
    })

    it('records exactly what was shown, and the late fee only with the card authorization', () => {
        const t = bookingTerms(row(), { businessName: 'B', totalCents: 20000, depositCents: 5000 })
        const rec = consentRecord(t.items, ['policy', 'price', 'card', 'terms', 'age'], { at: '2027-01-01T00:00:00Z', ip: '1.2.3.4', userAgent: 'UA', policyId: 'p1', fees: { no_show_cents: 4000, late_cancel_cents: 10000 } })
        expect(rec.items.every(i => i.accepted)).toBe(true)
        expect(agreedLateCancelFee(rec)).toBe(10000)
        const noCard = { ...rec, items: rec.items.map(i => (i.key === 'card' ? { ...i, accepted: false } : i)) }
        expect(agreedLateCancelFee(noCard)).toBe(0)
        expect(agreedLateCancelFee(null)).toBe(0)
    })
})
