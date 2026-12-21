import { describe, expect, it } from 'vitest'
import { FEATURES } from './features'
import { ALL_SPECIALTIES as SPECIALTIES } from './specialties'
import { FEATURE_LINKS, PRICING_HREF, SPECIALTY_LINKS } from './menu'
import { STYLIST_MEDIA } from './media'

const pages = [...Object.values(SPECIALTIES), ...Object.values(FEATURES)]
const menuHrefs = new Set([...SPECIALTY_LINKS, ...FEATURE_LINKS].map(l => l.href))
// Pages may also link to /pricing in their "Keep reading" links.
const allHrefs = new Set([...menuHrefs, PRICING_HREF])

describe('marketing pages', () => {
    it('every menu link has a page', () => {
        for (const l of SPECIALTY_LINKS) expect(SPECIALTIES).toHaveProperty(l.href.replace('/for/', ''))
        for (const l of FEATURE_LINKS) expect(FEATURES).toHaveProperty(l.href.replace('/features/', ''))
    })

    it('every page is in the menu', () => {
        for (const slug of Object.keys(SPECIALTIES)) expect(menuHrefs.has(`/for/${slug}`)).toBe(true)
        for (const slug of Object.keys(FEATURES)) expect(menuHrefs.has(`/features/${slug}`)).toBe(true)
    })

    it.each(pages.map(p => [p.slug, p] as const))('%s links only to real pages and has its parts', (_slug, p) => {
        for (const href of p.related) expect(allHrefs.has(href)).toBe(true)
        // Every page links on to pricing and to at least one specialty page.
        expect(p.related).toContain(PRICING_HREF)
        expect(p.related.some(h => h.startsWith('/for/') && h !== `/for/${p.slug}`)).toBe(true)
        expect(p.pains).toHaveLength(3)
        expect(p.benefits).toHaveLength(6)
        expect(p.faq.length).toBeGreaterThanOrEqual(4)
        expect(p.metaDescription.length).toBeLessThanOrEqual(220)
        expect(p.kind === 'specialty' ? p.sampleMenus : p.steps).toBeTruthy()
        expect(p.rows.length).toBeGreaterThanOrEqual(2)
        // A menu section or a price-picker needs a sample menu to show.
        const needsMenu = p.sections.some(s => s.type === 'menu') || p.heroVisual.widget.kind === 'price-picker'
        if (needsMenu) expect(p.sampleMenus?.menus.length).toBeGreaterThan(0)
    })

    it('sample menus have a cell for every column', () => {
        for (const p of pages) for (const m of p.sampleMenus?.menus ?? []) {
            for (const row of m.rows) expect(row.cells).toHaveLength(m.columns.length)
        }
    })

    it('pages do not all share one layout', () => {
        const shapes = new Set(pages.map(p => [p.theme.hero, ...p.sections.map(s => s.type + ('style' in s ? ':' + s.style : ''))].join('|')))
        expect(shapes.size).toBe(pages.length)
    })

    it('feature pages tell a story and use placeholders until real media is added', () => {
        for (const p of Object.values(FEATURES)) {
            expect(p.solutionTitle).toBeTruthy()
            const visuals = [p.heroVisual, ...p.rows.map(r => r.visual), ...p.sections.flatMap(s => s.type === 'demo' ? [s.visual] : [])]
            for (const v of visuals) expect(v.widget.kind).toBe('placeholder')
        }
    })

    it('no page compares AfroAllure with another app', () => {
        const text = JSON.stringify(pages, (_k, v) => (typeof v === 'object' && v?.$$typeof ? String(v.props?.children ?? '') : v))
        expect(text).not.toMatch(/StyleSeat|GlossGenius|Acuity|Vagaro|Booksy|Fresha/i)
    })

    it('every stylist photo or reel records when permission was given', () => {
        for (const m of STYLIST_MEDIA) {
            expect(m.permissionGiven).toMatch(/^\d{4}-\d{2}-\d{2}$/)
            expect(m.credit.name.trim()).not.toBe('')
        }
    })
})
