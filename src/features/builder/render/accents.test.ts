import { describe, expect, it } from 'vitest'
import { buildGoogleFontsUrl } from '@/lib/extractFonts'
import { accentSegments, plainText } from './primitives'

describe('accent words', () => {
    it('splits *starred* words out of a headline', () => {
        expect(accentSegments('Hair is *heritage*.')).toEqual([
            { text: 'Hair is ', accent: false },
            { text: 'heritage', accent: true },
            { text: '.', accent: false },
        ])
        expect(accentSegments('*Beauty*, *unhurried*').filter(s => s.accent).map(s => s.text)).toEqual(['Beauty', 'unhurried'])
    })
    it('leaves a lone star and plain text alone', () => {
        expect(accentSegments('5* service')).toEqual([{ text: '5* service', accent: false }])
        expect(plainText('Your chair is *waiting*.')).toBe('Your chair is waiting.')
    })
})

describe('buildGoogleFontsUrl', () => {
    it('asks for italics only for families that have them', () => {
        const url = buildGoogleFontsUrl([{ family: 'Bodoni Moda', weights: [500, 400], italic: true }, { family: 'Jost', weights: [400] }])
        expect(url).toBe('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;0,500;1,400;1,500&family=Jost:wght@400&display=swap')
    })
})
