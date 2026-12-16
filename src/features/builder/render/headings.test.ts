import { describe, expect, it } from 'vitest'
import { primaryHeroId } from './headings'

const hero = (id: string, hideMobile = false) => ({ type: 'Hero', props: { id, style: { visibility: { hideMobile, hideDesktop: false } } } })
const other = (id: string) => ({ type: 'Services', props: { id } })

describe('primaryHeroId', () => {
    it('is the first Hero', () => {
        expect(primaryHeroId([other('s1'), hero('h1'), hero('h2')])).toBe('h1')
    })

    it('skips a Hero hidden on phones when another one shows there', () => {
        expect(primaryHeroId([hero('desk', true), hero('phone')])).toBe('phone')
    })

    it('falls back to the first Hero when every Hero is hidden on phones', () => {
        expect(primaryHeroId([hero('a', true), hero('b', true)])).toBe('a')
    })

    it('is null with no Hero, so the page adds its own h1', () => {
        expect(primaryHeroId([other('s1')])).toBeNull()
        expect(primaryHeroId([])).toBeNull()
        expect(primaryHeroId(undefined)).toBeNull()
    })
})
