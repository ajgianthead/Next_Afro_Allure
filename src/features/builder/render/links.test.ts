import { describe, expect, it } from 'vitest'
import { resolveHref, sectionLinks } from './links'

const bookHref = (id?: string) => `/book${id ? `?service=${id}` : ''}`

describe('resolveHref', () => {
    it('goes to the booking page, optionally with a service', () => {
        expect(resolveHref('book', bookHref)).toBe('/book')
        expect(resolveHref('', bookHref)).toBe('/book')
        expect(resolveHref('book:abc', bookHref)).toBe('/book?service=abc')
    })
    it('keeps section anchors and safe outside links', () => {
        expect(resolveHref('#services', bookHref)).toBe('#services')
        expect(resolveHref('https://instagram.com/kay', bookHref)).toBe('https://instagram.com/kay')
        expect(resolveHref('tel:+15555550123', bookHref)).toBe('tel:+15555550123')
    })
    it('blocks script links', () => {
        expect(resolveHref('javascript:alert(1)', bookHref)).toBe('#')
    })
})

describe('sectionLinks', () => {
    const page = [
        { type: 'Navbar' }, { type: 'Hero' }, { type: 'Policies', props: { id: 'p' } }, { type: 'Spacer' }, { type: 'BookNow' },
        { type: 'Gallery' }, { type: 'Gallery', props: { style: { anchor: 'nails' } } }, { type: 'Gallery' },
    ]
    it('lists the sections on the page, policies included, by their link names', () => {
        expect(sectionLinks(page)).toEqual([
            { href: '#hero', label: 'Hero' }, { href: '#policies', label: 'Policies' }, { href: '#book-now', label: 'Book now banner' },
            { href: '#gallery', label: 'Gallery' }, { href: '#nails', label: 'Gallery (#nails)' },
        ])
    })
    it('keeps a link to a section that is gone', () => {
        expect(sectionLinks([{ type: 'Hero' }], '#about')).toContainEqual({ href: '#about', label: '#about (not on your page)' })
        expect(sectionLinks([{ type: 'Hero' }], 'book')).toHaveLength(1)
    })
})
