import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BuilderPage } from './BuilderPage'
import { SAMPLE_METADATA } from '../sample'
import { HeroSection } from '../sections/hero'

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
