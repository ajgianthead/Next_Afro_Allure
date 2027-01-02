import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BuilderPage } from './BuilderPage'
import { SAMPLE_METADATA } from '../sample'
import { HeroSection } from '../sections/hero'
import { FooterSection } from '../sections/footer'

const section = (type: string, id: string, heading = '', layout = 1) => ({ type, props: { id, layout, content: heading ? { heading } : {} } })
const page = (...content: ReturnType<typeof section>[]) => ({ root: { props: { templateId: 'fade-house' } }, content })
const h1s = (html: string) => [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'))

describe('BuilderPage headings', () => {
    it('has one h1, from the Hero', () => {
        const html = renderToStaticMarkup(<BuilderPage page={page(section('Hero', 'a', 'Braids by Kayla'))} metadata={SAMPLE_METADATA} />)
        expect(h1s(html)).toEqual(['Braids by Kayla'])
    })

    it('makes a second Hero heading an h2', () => {
        const html = renderToStaticMarkup(<BuilderPage page={page(section('Hero', 'a', 'First'), section('Hero', 'b', 'Second'))} metadata={SAMPLE_METADATA} />)
        expect(h1s(html)).toEqual(['First'])
        expect(html).toMatch(/<h2[^>]*>.*Second/)
    })

    it('adds a hidden h1 with the business name when there is no Hero', () => {
        const html = renderToStaticMarkup(<BuilderPage page={page(section('About', 'c'))} metadata={SAMPLE_METADATA} />)
        expect(h1s(html)).toEqual([SAMPLE_METADATA.info.businessName])
        expect(html).toContain('<h1 class="sr-only">')
    })

    it.each(HeroSection.layouts.map((_, i) => [i + 1]))('Hero layout %i: exactly one h1, first or second on the page', layout => {
        for (const order of ['first', 'second']) {
            const heroes = [section('Hero', 'main', 'Main heading', layout), section('Hero', 'other', 'Other heading', layout)]
            const html = renderToStaticMarkup(<BuilderPage page={page(...(order === 'first' ? heroes : heroes.reverse()))} metadata={SAMPLE_METADATA} />)
            expect(h1s(html)).toHaveLength(1)
        }
    })
})

const afroallureLinks = (html: string) => [...html.matchAll(/<a[^>]*href="https:\/\/afroallure\.co"[^>]*>/g)].map(m => m[0])

describe('Booking by AfroAllure link', () => {
    it.each(FooterSection.layouts.map((_, i) => [i + 1]))('Footer layout %i has exactly one followed link', layout => {
        const html = renderToStaticMarkup(<BuilderPage page={page(section('Hero', 'a', 'Name'), section('Footer', 'f', '', layout))} metadata={SAMPLE_METADATA} />)
        const links = afroallureLinks(html)
        expect(links).toHaveLength(1)
        expect(links[0]).not.toMatch(/nofollow|ugc|sponsored/)
    })

    it('is added to a page without a Footer section', () => {
        const html = renderToStaticMarkup(<BuilderPage page={page(section('Hero', 'a', 'Name'))} metadata={SAMPLE_METADATA} />)
        expect(afroallureLinks(html)).toHaveLength(1)
    })
})

describe('Policies section', () => {
    const policies = (layout: number, content: Record<string, unknown>) => ({ type: 'Policies', props: { id: 'p', layout, content } })
    const html = (layout: number, content: Record<string, unknown> = {}) =>
        renderToStaticMarkup(<BuilderPage page={page(policies(layout, content) as any)} metadata={SAMPLE_METADATA} />)
    // Cards, accordion, columns, lists, table and the rest; 3, 7, 14, 16, 19, 20 each have one purpose.
    const both = [1, 2, 4, 5, 6, 8, 9, 10, 11, 13, 15, 17, 18]
    it.each(both)('layout %i shows the cards and the before-your-appointment list', layout => {
        expect(html(layout)).toContain('Bring a scarf for after.')
        expect(html(layout, { showPrep: false })).not.toContain('Bring a scarf for after.')
        expect(html(layout)).toMatch(/deposit/i)
    })
    it.each(Array.from({ length: 20 }, (_, i) => [i + 1]))('layout %i renders with every card removed', layout => {
        const edits = Object.fromEntries(['deposit', 'cancel', 'reschedule', 'late', 'noshow'].map(id => [id, { hidden: true }]))
        expect(html(layout, { edits })).not.toContain('holds your spot')
        expect(html(layout, { edits, showPrep: false, showCards: false })).toBeTruthy()
    })
    it('uses the business’s wording', () => {
        expect(html(1, { edits: { cancel: { title: 'Need to cancel?' } } })).toContain('Need to cancel?')
    })
})
