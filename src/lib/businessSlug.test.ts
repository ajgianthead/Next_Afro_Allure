import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { RESERVED_SUBDOMAINS, slugify, validateSlug } from './businessSlug'
import { businessSitePath, businessSubdomainFromHost } from './businessHost'
import { bookingUrl } from './bookingUrl'

describe('slugify', () => {
    it('makes names subdomain-safe', () => {
        expect(slugify("Kayla's Braids & Co.")).toBe('kaylas-braids-and-co')
        expect(slugify('  Crème   Brûlée Beauty ')).toBe('creme-brulee-beauty')
        expect(slugify('x'.repeat(80))).toHaveLength(63)
    })
})

describe('validateSlug', () => {
    it('accepts DNS-safe names', () => {
        expect(validateSlug('kaylas-braids')).toBeNull()
        expect(validateSlug('studio24')).toBeNull()
    })
    it('rejects bad or reserved names', () => {
        expect(validateSlug('ab')).not.toBeNull()
        expect(validateSlug('-kayla')).not.toBeNull()
        expect(validateSlug('kayla--braids')).not.toBeNull()
        expect(validateSlug('Kayla')).not.toBeNull()
        expect(validateSlug('beta')).toMatch(/reserved/)
        expect(validateSlug('reminder')).toMatch(/reserved/)
        expect(validateSlug('bounce')).toMatch(/reserved/)
        for (const name of ['webmail', 'autodiscover', 'pricing', 'features', 'contact', 'postmaster', 'webhooks']) {
            expect(validateSlug(name)).toMatch(/reserved/)
        }
    })
})

describe('businessSubdomainFromHost', () => {
    it('finds the business on its subdomain', () => {
        expect(businessSubdomainFromHost('kayla.afroallure.co', 'afroallure.co')).toBe('kayla')
        expect(businessSubdomainFromHost('KAYLA.afroallure.co', 'afroallure.co')).toBe('kayla')
    })
    it('treats the app and reserved hosts as not-a-business', () => {
        expect(businessSubdomainFromHost('beta.afroallure.co', 'afroallure.co')).toBeNull()
        expect(businessSubdomainFromHost('www.afroallure.co', 'afroallure.co')).toBeNull()
        expect(businessSubdomainFromHost('afroallure.co', 'afroallure.co')).toBeNull()
        expect(businessSubdomainFromHost('a.b.afroallure.co', 'afroallure.co')).toBeNull()
        expect(businessSubdomainFromHost('kayla.afroallure.co', undefined)).toBeNull()
    })
})

describe('links', () => {
    const env = { ...process.env }
    afterEach(() => { process.env = { ...env } })

    it('uses the subdomain when the root domain is configured', () => {
        process.env.NEXT_PUBLIC_BOOKING_ROOT_DOMAIN = 'afroallure.co'
        expect(bookingUrl('kayla')).toBe('https://kayla.afroallure.co')
        expect(bookingUrl('kayla', '/book')).toBe('https://kayla.afroallure.co/book')
        expect(businessSitePath('kayla', '/book', 'kayla.afroallure.co')).toBe('/book')
        expect(businessSitePath('kayla', '/book', 'beta.afroallure.co')).toBe('/business/kayla/book')
    })
    it('falls back to the app path when it is not', () => {
        delete process.env.NEXT_PUBLIC_BOOKING_ROOT_DOMAIN
        process.env.NEXT_PUBLIC_BASE_URL = 'https://beta.afroallure.co'
        expect(bookingUrl('kayla', '/book')).toBe('https://beta.afroallure.co/business/kayla/book')
        expect(businessSitePath('kayla', '/book', 'kayla.afroallure.co')).toBe('/business/kayla/book')
    })
})

describe('database constraint', () => {
    const migration = readFileSync(resolve(__dirname, '../../supabase/migrations/20261216000000_business_slug_constraints.sql'), 'utf8')

    it('reserves the same names as the app', () => {
        const values = migration.slice(migration.indexOf('insert into public.reserved_subdomains'), migration.indexOf('on conflict (name)'))
        const inDb = [...values.matchAll(/\('([a-z0-9-]+)'\)/g)].map(m => m[1]).sort()
        expect(inDb).toEqual([...RESERVED_SUBDOMAINS].sort())
    })

    it('uses a format rule that agrees with validateSlug', () => {
        const rule = new RegExp(migration.match(/check \(url_name ~ '([^']+)'/)![1])
        const db = (s: string) => rule.test(s) && !s.includes('--')
        for (const s of ['kayla', 'braids-by-kayla', 'a1b', 'x'.repeat(63)]) expect(db(s), s).toBe(true)
        for (const s of ['ab', 'Kayla', '-kayla', 'kayla-', 'ka--yla', 'kay_la', 'x'.repeat(64)]) expect(db(s), s).toBe(false)
        for (const s of ['kayla', 'braids-by-kayla', 'ab', 'Kayla', '-kayla', 'ka--yla', 'x'.repeat(64)]) {
            expect(db(s), s).toBe(validateSlug(s) === null)
        }
    })
})

