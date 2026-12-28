import { describe, expect, it } from 'vitest'
import { motionViolations, proViolations, stampMotion } from './gating'
import { DEFAULT_ANIMATION } from './types'

const sec = (id: string, layout: number, animation = DEFAULT_ANIMATION) => ({ type: 'Hero', props: { id, layout, animation } })

describe('proViolations', () => {
    it('lets Growth use anything', () => {
        expect(proViolations([sec('a', 20, { ...DEFAULT_ANIMATION, entrance: 'words' })], [], 'GROWTH')).toEqual([])
    })
    it('lets Starter use layouts 1–8 and basic animations', () => {
        expect(proViolations([sec('a', 8), sec('b', 1, { ...DEFAULT_ANIMATION, hover: 'lift' })], [], 'STARTER')).toEqual([])
    })
    it('refuses a new Pro layout or animation on Starter', () => {
        expect(proViolations([sec('a', 9)], [], 'STARTER')).toEqual([{ id: 'a', type: 'Hero', what: 'layout' }])
        expect(proViolations([sec('a', 2, { ...DEFAULT_ANIMATION, entrance: 'blur-in' })], [], 'STARTER')).toEqual([{ id: 'a', type: 'Hero', what: 'animation' }])
        expect(proViolations([sec('a', 2, { ...DEFAULT_ANIMATION, countUp: true })], [], 'STARTER')).toHaveLength(1)
    })
    it('keeps Pro choices a Starter business already published', () => {
        const pro = { ...DEFAULT_ANIMATION, scroll: 'parallax-slow' as const }
        expect(proViolations([sec('a', 14, pro)], [sec('a', 14, pro)], 'STARTER')).toEqual([])
        // …but changing to a different Pro layout counts as new
        expect(proViolations([sec('a', 15)], [sec('a', 14)], 'STARTER')).toEqual([{ id: 'a', type: 'Hero', what: 'layout' }])
    })
})

describe('keeping Growth choices after the plan lapses', () => {
    it('lets timing change on a live Pro animation, but not a new Pro choice', () => {
        const pro = { ...DEFAULT_ANIMATION, entrance: 'blur-in' as const }
        expect(proViolations([sec('a', 2, { ...pro, duration: 1200 })], [sec('a', 2, pro)], 'STARTER')).toEqual([])
        expect(proViolations([sec('a', 2, { ...pro, hover: 'tilt' })], [sec('a', 2, pro)], 'STARTER')).toHaveLength(1)
    })
    it('refuses a Pro layout once the live site switched away from it', () => {
        expect(proViolations([sec('a', 14)], [sec('a', 3)], 'STARTER')).toHaveLength(1)
    })
})

describe('site-wide motion', () => {
    it('Growth stamps motion so it keeps playing on Starter', () => {
        expect(stampMotion({ smoothScroll: true }, null, 'GROWTH').motionKept).toBe(true)
        expect(stampMotion({ smoothScroll: false }, null, 'GROWTH').motionKept).toBeUndefined()
    })
    it('Starter keeps live motion from Growth, but cannot turn on more', () => {
        const live = { smoothScroll: true, intro: 'name' as const, motionKept: true }
        expect(motionViolations({ smoothScroll: true, intro: 'name' }, live, 'STARTER')).toEqual([])
        expect(motionViolations({ smoothScroll: true, intro: 'name', viewCursor: true }, live, 'STARTER')).toEqual(['viewCursor'])
        expect(motionViolations({ intro: 'logo' }, live, 'STARTER')).toEqual(['intro'])
        expect(stampMotion({ smoothScroll: true }, live, 'STARTER').motionKept).toBe(true)
    })
    it('Starter motion never published on Growth is not kept', () => {
        expect(motionViolations({ smoothScroll: true }, { smoothScroll: true }, 'STARTER')).toEqual(['smoothScroll'])
    })
})
