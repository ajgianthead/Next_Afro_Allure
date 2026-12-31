import { describe, expect, it } from 'vitest'
import { labelsFor, parseIndustries } from './industries'
import { templatesFor } from './components/styleTemplates'
import { optionLabels } from './pricing'

describe('industries', () => {
    it('defaults to hair and drops unknown values', () => {
        expect(parseIndustries(null)).toEqual(['hair'])
        expect(parseIndustries(['nails', 'bogus', 'nails'])).toEqual(['nails'])
    })
    it('names option groups for the first industry', () => {
        expect(labelsFor(['nails']).size).toBe('Shape')
        expect(labelsFor(['hair']).supplies).toBe('Hair')
    })
    it('puts templates for my industries first', () => {
        const { mine, more } = templatesFor(['nails'])
        expect(mine.length).toBeGreaterThan(0)
        expect(mine.every(t => t.industry === 'nails')).toBe(true)
        expect(more.some(t => (t.industry ?? 'hair') === 'hair')).toBe(true)
    })
    it('falls back to the classic option names', () => {
        expect(optionLabels(null)).toEqual({ size: 'Size', length: 'Length', supplies: 'Hair' })
        expect(optionLabels({ labels: { size: 'Set', length: '', supplies: 'Lashes' } } as any).size).toBe('Set')
    })
})
