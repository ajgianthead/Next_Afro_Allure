import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { needsTerms, TERMS_EFFECTIVE, TERMS_VERSION } from './terms'
import { hasUnseenRelease, LATEST_RELEASE, RELEASES } from './releases'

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
        expect(hasUnseenRelease({ last_update_seen: null })).toBe(true)
        expect(hasUnseenRelease({ last_update_seen: LATEST_RELEASE.id })).toBe(false)
        expect(hasUnseenRelease({})).toBe(false)
    })
    it('has unique ids', () => {
        expect(new Set(RELEASES.map(r => r.id)).size).toBe(RELEASES.length)
    })
})
