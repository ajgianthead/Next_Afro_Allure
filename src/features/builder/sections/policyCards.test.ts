import { describe, expect, it } from 'vitest'
import { SAMPLE_METADATA } from '../sample'
import { applyPolicyEdits, prepLines, settingsPolicies } from './policyCards'

const cards = settingsPolicies(SAMPLE_METADATA.info.policies)

describe('applyPolicyEdits', () => {
    it('leaves untouched cards following Booking Settings', () => {
        expect(applyPolicyEdits(cards, undefined)).toEqual(cards)
        expect(applyPolicyEdits(cards, { deposit: {} })).toEqual(cards)
    })
    it('removes hidden cards and uses the business wording on edited ones', () => {
        const out = applyPolicyEdits(cards, { deposit: { hidden: true }, cancel: { title: 'Need to cancel?', text: 'Text me.' } })
        expect(out.some(c => c.id === 'deposit')).toBe(false)
        expect(out.find(c => c.id === 'cancel')).toMatchObject({ title: 'Need to cancel?', short: 'Need to cancel?', text: 'Text me.' })
        expect(out).toHaveLength(cards.length - 1)
    })
    it('falls back to the settings wording when an edit is emptied', () => {
        expect(applyPolicyEdits(cards, { cancel: { title: ' ', text: '' } })).toEqual(cards)
    })
})

describe('prepLines', () => {
    it('prefers the business’s own lines', () => expect(prepLines('Wash hair\n\nBring a scarf', 'Other.')).toEqual(['Wash hair', 'Bring a scarf']))
    it('keeps the note’s line breaks, else splits sentences', () => {
        expect(prepLines('', 'Hair washed. Blown out.\nNo guests')).toEqual(['Hair washed. Blown out.', 'No guests'])
        expect(prepLines('', 'Hair washed. No guests.')).toEqual(['Hair washed.', 'No guests.'])
        expect(prepLines('', '')).toEqual([])
    })
})
