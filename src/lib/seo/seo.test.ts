import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { StylistProfile } from '@/features/stylistSeo/profile'

// robots.ts and sitemap.ts answer per host, and the sitemap reads stylist sites.
const request = vi.hoisted(() => ({ host: 'afroallure.co' }))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: request.host }) }))
const stylist = (urlName: string, over: Partial<StylistProfile> = {}): StylistProfile => ({
    businessId: urlName, urlName, name: urlName, specialty: null, city: null, state: null, bio: 'Braids.',
    serviceNames: ['Knotless'], photos: [], logo: null, phone: null, sameAs: [], published: true, ...over,
})
const stylists = vi.hoisted(() => ({ list: [] as StylistProfile[] }))
vi.mock('@/features/stylistSeo/load', () => ({
    listIndexableStylists: async () => stylists.list,
    loadStylistProfile: async (name: string) => stylists.list.find(p => p.urlName === name) ?? null,
}))
import nextConfig from '../../../next.config.mjs'
import robots from '@/app/robots'
import sitemap, { SITEMAP_PATHS } from '@/app/sitemap'
import { FEATURES } from '@/features/marketing/features'
import { ALL_SPECIALTIES } from '@/features/marketing/specialties'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, TITLE_SUFFIX, pageMetadata } from './metadata'
import { JsonLd, faqPageLd, softwareApplicationLd } from './jsonLd'
import { PRIVATE_PATH_PREFIXES } from './privatePaths'

const MARKETING_PAGES = [...Object.values(FEATURES), ...Object.values(ALL_SPECIALTIES)]

describe('page titles', () => {
    it('are all different', () => {
        expect(new Set(MARKETING_PAGES.map(p => p.metaTitle)).size).toBe(MARKETING_PAGES.length)
    })

    it.each(MARKETING_PAGES.map(p => [p.slug, p.metaTitle] as const))(
        '%s fits in 60 characters with the suffix, and carries no suffix of its own',
        (_slug, title) => {
            expect(title).not.toMatch(/AfroAllure$/)
            expect((title + TITLE_SUFFIX).length).toBeLessThanOrEqual(MAX_TITLE_LENGTH)
        },
    )
})

describe('page descriptions', () => {
    it('are all different', () => {
        expect(new Set(MARKETING_PAGES.map(p => p.metaDescription)).size).toBe(MARKETING_PAGES.length)
    })

    it.each(MARKETING_PAGES.map(p => [p.slug, p.metaDescription] as const))('%s fits in 155 characters', (_slug, description) => {
        expect(description.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH)
    })
})

describe('pageMetadata', () => {
    it('sets a self-canonical and full social cards with the default image', () => {
        const m = pageMetadata({ title: 'Pricing', description: 'd', path: '/pricing' })
        expect(m.title).toBe('Pricing')
        expect(m.alternates?.canonical).toBe('/pricing')
        expect(m.openGraph).toMatchObject({ title: 'Pricing | AfroAllure', url: '/pricing', images: [{ url: '/og/default.png' }] })
        expect(m.twitter).toMatchObject({ card: 'summary_large_image', images: ['/og/default.png'] })
        expect(m.robots).toBeUndefined()
    })

    it('can skip the suffix and mark a page noindex', () => {
        const m = pageMetadata({ title: 'Home', description: 'd', path: '/', absoluteTitle: true, noindex: true })
        expect(m.title).toEqual({ absolute: 'Home' })
        expect(m.robots).toEqual({ index: false, follow: false })
    })
})

describe('robots and sitemap', () => {
    beforeEach(() => {
        process.env.NEXT_PUBLIC_BOOKING_ROOT_DOMAIN = 'afroallure.co'
        request.host = 'afroallure.co'
        stylists.list = [stylist('kayla'), stylist('nia')]
    })
    afterEach(() => { delete process.env.NEXT_PUBLIC_BOOKING_ROOT_DOMAIN })

    it('app domain: disallows every private area and points at its sitemap', async () => {
        const r = await robots()
        const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules
        for (const p of ['/dashboard', '/admin', '/api', '/login', '/register', '/auth', '/appointment', '/onboarding']) {
            expect(rule.disallow).toContain(p)
        }
        expect(r.sitemap).toMatch(/\/sitemap\.xml$/)
    })

    it('stylist subdomain: its own robots.txt pointing at its own sitemap', async () => {
        request.host = 'kayla.afroallure.co'
        const r = await robots()
        const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules
        expect(r.sitemap).toBe('https://kayla.afroallure.co/sitemap.xml')
        expect(rule.disallow).toEqual(['/book/complete', '/refer/', '/api/'])
    })

    it('sends X-Robots-Tag noindex on every disallowed app path', async () => {
        const headers = await nextConfig.headers!()
        const noindexSources = headers
            .filter(h => h.headers.some(x => x.key === 'X-Robots-Tag' && x.value.includes('noindex')))
            .map(h => h.source)
        for (const prefix of PRIVATE_PATH_PREFIXES) {
            const base = prefix.replace(/\/$/, '')
            expect(noindexSources.some(s => s === base || s.startsWith(`${base}/`)), prefix).toBe(true)
        }
    })

    it('app domain: the public pages and every indexable stylist site, nothing private', async () => {
        const urls = (await sitemap()).map(e => e.url)
        const paths = urls.map(u => new URL(u).pathname)
        expect(paths).toContain('/pricing')
        expect(paths).toContain('/features/scheduling')
        expect(paths).toContain('/for/braiders')
        expect(paths).not.toContain('/marketplace')
        expect(urls).toContain('https://kayla.afroallure.co')
        expect(urls).toContain('https://nia.afroallure.co')
        for (const { path } of SITEMAP_PATHS) {
            expect(PRIVATE_PATH_PREFIXES.some(p => path.startsWith(p))).toBe(false)
        }
    })

    it('stylist subdomain: only its own home page, and nothing when thin or unpublished', async () => {
        request.host = 'kayla.afroallure.co'
        expect((await sitemap()).map(e => e.url)).toEqual(['https://kayla.afroallure.co'])
        stylists.list = [stylist('kayla', { bio: '', serviceNames: [] })]
        expect(await sitemap()).toEqual([])
        stylists.list = [stylist('kayla', { published: false })]
        expect(await sitemap()).toEqual([])
    })
})

describe('JSON-LD', () => {
    it('escapes "<" so page text cannot close the script tag', () => {
        const html = renderToStaticMarkup(JsonLd({ data: faqPageLd([['</script><b>hi', 'ok']]) }))
        expect(html).not.toContain('</script><b>')
        expect(html).toContain('\\u003c/script>')
    })

    it('describes the plans with their real names, prices and limits', () => {
        const offers = softwareApplicationLd().offers as { name: string; price: string; description: string }[]
        expect(offers.map(o => [o.name, o.price])).toEqual([['Starter', '0'], ['Growth (monthly)', '35.00'], ['Growth (yearly)', '350.00']])
        expect(offers[0].description).toContain('10 bookings a month')
        expect(offers[1].description).toContain('30-day free trial')
    })
})
