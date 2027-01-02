import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { needsTerms, TERMS_EFFECTIVE, TERMS_VERSION } from './terms'
import { BUILT_IN_RELEASE, hasUnseenRelease, releaseMonth, updateProblem } from './releases'
import { parseUpdate, safeHref } from './markup'

describe('terms', () => {
    it('asks until this version is agreed to', () => {
        expect(needsTerms({ terms_version: null })).toBe(true)
        expect(needsTerms({ terms_version: '2025-01-01' })).toBe(true)
        expect(needsTerms({ terms_version: TERMS_VERSION })).toBe(false)
    })
    it('never asks before the database can save the answer', () => {
        expect(needsTerms({ business_id: 'x' })).toBe(false)
        expect(needsTerms(null)).toBe(false)
    })
    it('matches the date on the documents', () => {
        for (const page of ['terms', 'privacy']) {
            expect(readFileSync(`src/app/${page}/page.tsx`, 'utf8')).toContain(`Effective ${TERMS_EFFECTIVE}`)
        }
    })
})

describe("what's new", () => {
    it('shows the newest update once', () => {
        expect(hasUnseenRelease({ last_update_seen: null }, BUILT_IN_RELEASE)).toBe(true)
        expect(hasUnseenRelease({ last_update_seen: BUILT_IN_RELEASE.id }, BUILT_IN_RELEASE)).toBe(false)
        expect(hasUnseenRelease({}, BUILT_IN_RELEASE)).toBe(false)
        expect(hasUnseenRelease({ last_update_seen: null }, null)).toBe(false)
    })
    it('starts the table with the same update the app has built in', () => {
        const sql = readFileSync('supabase/migrations/20270108000000_product_updates.sql', 'utf8').replace(/\r\n/g, '\n')
        for (const text of [BUILT_IN_RELEASE.id, BUILT_IN_RELEASE.title, BUILT_IN_RELEASE.intro, BUILT_IN_RELEASE.body.replace(/\r\n/g, '\n')]) expect(sql).toContain(text)
    })
    it('names the month in US Eastern time', () => {
        expect(releaseMonth(BUILT_IN_RELEASE.publishedAt)).toBe('January 2027')
    })
    it('needs a title to save, and everything to publish', () => {
        expect(updateProblem({ title: ' ', intro: '', body: '' }, false)).toMatch(/title/)
        expect(updateProblem({ title: 'A', intro: '', body: '' }, false)).toBeNull()
        expect(updateProblem({ title: 'A', intro: '', body: 'x' }, true)).toMatch(/intro/)
        expect(updateProblem({ title: 'A', intro: 'b', body: ' ' }, true)).toMatch(/Write/)
        expect(updateProblem({ title: 'A'.repeat(81), intro: '', body: '' }, false)).toMatch(/80/)
    })
})

describe('update markup', () => {
    it('reads the icon, link and Growth badge from a heading', () => {
        expect(parseUpdate('Hello\n\n## :calendar: [Sync](/dashboard/x) {Growth}\nBody **bold**\n\n- a\n## Plain\n')).toEqual({
            lead: 'Hello',
            sections: [
                { icon: 'calendar', title: 'Sync', href: '/dashboard/x', growth: true, body: 'Body **bold**\n\n- a' },
                { icon: 'new', title: 'Plain', href: null, growth: false, body: '' },
            ],
        })
    })
    it('leaves an unknown icon as text, and headings inside code alone', () => {
        expect(parseUpdate('## :nope: Hi').sections[0]).toMatchObject({ icon: 'new', title: ':nope: Hi' })
        expect(parseUpdate('```\n## not a row\n```').sections).toHaveLength(0)
    })
    it('allows only safe links', () => {
        for (const ok of ['/dashboard', 'https://a.co', 'mailto:a@b.co']) expect(safeHref(ok)).toBe(ok)
        for (const bad of ['javascript:alert(1)', '//evil.co', '/\\evil.co', 'data:text/html,x', '', null]) expect(safeHref(bad)).toBeNull()
        expect(parseUpdate('## [x](javascript:alert)').sections[0].href).toBeNull()
    })
})
