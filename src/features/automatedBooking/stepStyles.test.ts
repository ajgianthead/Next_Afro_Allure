import { describe, expect, it } from 'vitest'
import { canUseStepStyle, stepStyleOf } from './stepStyles'

describe('step styles', () => {
    it('gives every plan Classic and Progress bar, Growth the rest', () => {
        expect(canUseStepStyle('progress', 'STARTER', 'classic')).toBe(true)
        expect(canUseStepStyle('pills', 'STARTER', 'classic')).toBe(false)
        expect(canUseStepStyle('editorial', 'GROWTH', 'classic')).toBe(true)
    })
    it('keeps a Growth style a Starter page already has', () => {
        expect(canUseStepStyle('pills', 'STARTER', 'pills')).toBe(true)
        expect(canUseStepStyle('editorial', 'STARTER', 'pills')).toBe(false)
    })
    it('falls back to Classic for anything unknown', () => {
        expect(stepStyleOf(undefined)).toBe('classic')
        expect(stepStyleOf('fancy')).toBe('classic')
        expect(stepStyleOf('editorial')).toBe('editorial')
    })
})
