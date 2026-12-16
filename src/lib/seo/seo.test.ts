import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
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
    it('disallows every private area and points at the sitemap', () => {
        const r = robots()
        const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules
        for (const p of ['/dashboard', '/admin', '/api', '/login', '/register', '/auth', '/appointment', '/onboarding']) {
            expect(rule.disallow).toContain(p)
        }
        expect(r.sitemap).toMatch(/\/sitemap\.xml$/)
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

    it('lists the public pages, including /pricing, and nothing private', () => {
        const urls = sitemap().map(e => new URL(e.url).pathname)
        expect(urls).toContain('/pricing')
        expect(urls).toContain('/features/scheduling')
        expect(urls).toContain('/for/braiders')
        expect(urls).not.toContain('/marketplace')
        for (const { path } of SITEMAP_PATHS) {
            expect(PRIVATE_PATH_PREFIXES.some(p => path.startsWith(p))).toBe(false)
        }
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
