import { describe, expect, it } from 'vitest'
import { buildProfile, clip, isThin, plainText, type ProfileRows, type StylistProfile } from './profile'
import { localBusinessLd, stylistDescription, stylistMetadata, stylistTitle } from './metadata'

const profile = (over: Partial<StylistProfile> = {}): StylistProfile => ({
    businessId: 'b1', urlName: 'kayla', name: 'Braids by Kayla', specialty: 'Knotless Braids', city: 'Atlanta', state: 'GA',
    bio: '', serviceNames: [], photos: [], logo: null, phone: null, sameAs: [], published: true, ...over,
})

const media = (url: string) => ({ url, path: '', kind: 'image' })
const rows = (over: Partial<ProfileRows> = {}, settings: Record<string, unknown> = {}): ProfileRows => ({
    business: { business_id: 'b1', business_name: 'Braids by Kayla', url_name: 'kayla', published_site: true, account_settings: settings },
    editor: null, services: [], marketplaceBio: null, ...over,
})
const builder = (content: { type: string; content: Record<string, unknown> }[], root: Record<string, unknown> = {}) => ({
    type: 'BUILDER',
    builder_data: { root: { props: { templateId: 'fade-house', ...root } }, content: content.map((s, i) => ({ type: s.type, props: { id: `s${i}`, layout: 1, content: s.content } })), zones: {} },
})

describe('plainText', () => {
    it('drops accent stars and Markdown', () => {
        expect(plainText('Beauty, *unhurried*.')).toBe('Beauty, unhurried.')
        expect(plainText('**Bold** and _soft_, see [my page](https://x.y)')).toBe('Bold and soft, see my page')
        expect(plainText('## Hello\n\nThere')).toBe('Hello There')
    })

    it('leaves a lone star or a math-like line alone', () => {
        expect(plainText('5 * 3 = 15')).toBe('5 * 3 = 15')
    })
})

describe('stylistTitle', () => {
    it('uses specialty and city when both were entered', () => {
        expect(stylistTitle(profile({ name: 'Kayla' }))).toBe('Kayla | Knotless Braids in Atlanta, GA: Book Online')
        // 63 characters with the state, so the state goes first.
        expect(stylistTitle(profile())).toBe('Braids by Kayla | Knotless Braids in Atlanta: Book Online')
    })

    it('drops what is missing instead of guessing', () => {
        expect(stylistTitle(profile({ specialty: null }))).toBe('Braids by Kayla | Book Online in Atlanta, GA')
        expect(stylistTitle(profile({ city: null, state: null }))).toBe('Braids by Kayla | Knotless Braids: Book Online')
        expect(stylistTitle(profile({ specialty: null, city: null, state: null }))).toBe('Braids by Kayla | Book Online')
    })

    it('stays within 60 characters by dropping parts', () => {
        const t = stylistTitle(profile({ name: 'The Very Long Named Braid and Loc Studio', specialty: 'Knotless Braids' }))
        expect(t.length).toBeLessThanOrEqual(60)
        expect(t.startsWith('The Very Long Named Braid and Loc Studio |')).toBe(true)
    })
})

describe('stylistDescription', () => {
    it('is their bio, shortened to 155 characters', () => {
        const d = stylistDescription(profile({ bio: 'Knotless braids and boho styles in a calm private studio. '.repeat(5) }))
        expect(d.length).toBeLessThanOrEqual(155)
        expect(d.endsWith('…')).toBe(true)
    })

    it('without a bio, lists the services they entered', () => {
        expect(stylistDescription(profile({ serviceNames: ['Knotless braids', 'Boho knotless'] })))
            .toBe('Book Knotless braids and Boho knotless with Braids by Kayla in Atlanta, GA online.')
    })
})

describe('stylistMetadata', () => {
    it('canonical is the site itself; the preview image is their photo, else their logo, else none', () => {
        const url = 'https://kayla.afroallure.co'
        const withPhoto = stylistMetadata(profile({ photos: ['https://cdn/p.jpg'], logo: 'https://cdn/l.png' }), url)
        expect(withPhoto.alternates?.canonical).toBe(url)
        expect(withPhoto.openGraph?.images).toEqual(['https://cdn/p.jpg'])
        expect(stylistMetadata(profile({ logo: 'https://cdn/l.png' }), url).openGraph?.images).toEqual(['https://cdn/l.png'])
        expect(stylistMetadata(profile(), url).openGraph).not.toHaveProperty('images')
    })

    it('noindexes thin pages but keeps following their links', () => {
        expect(stylistMetadata(profile(), 'u').robots).toEqual({ index: false, follow: true })
        expect(stylistMetadata(profile({ serviceNames: ['Silk press'] }), 'u').robots).toBeUndefined()
    })
})

describe('localBusinessLd', () => {
    it('only has what was entered: city and state, no street, no rating', () => {
        const ld = localBusinessLd(profile({ bio: 'Hi', serviceNames: ['Retwist'] }), 'https://kayla.afroallure.co')
        expect(ld['@type']).toBe('HairSalon')
        expect(ld.address).toEqual({ '@type': 'PostalAddress', addressLocality: 'Atlanta', addressRegion: 'GA' })
        expect(JSON.stringify(ld)).not.toMatch(/streetAddress|postalCode|aggregateRating|review/i)
        expect(ld).not.toHaveProperty('telephone')
    })

    it('leaves out the address when there is no city, and is a plain LocalBusiness without a specialty', () => {
        const ld = localBusinessLd(profile({ city: null, state: null, specialty: null }), 'u')
        expect(ld).not.toHaveProperty('address')
        expect(ld['@type']).toBe('LocalBusiness')
    })
})

describe('buildProfile', () => {
    it('takes city, state and specialty from settings, and skips "Other" and travel-only businesses', () => {
        const p = buildProfile(rows({}, { specialty: 'Locs', business_address: { city: ' Atlanta ', state: 'ga', street: '1 Main St' } }))
        expect([p.specialty, p.city, p.state]).toEqual(['Locs', 'Atlanta', 'GA'])
        expect(JSON.stringify(p)).not.toContain('Main St')
        expect(buildProfile(rows({}, { specialty: 'Other' })).specialty).toBeNull()
        expect(buildProfile(rows({}, { business_address: { city: 'Atlanta', no_address: true } })).city).toBeNull()
    })

    it('reads a builder site: name, bio, photos, logo, and a phone only from the Contact section', () => {
        const p = buildProfile(rows({
            editor: builder([
                { type: 'Hero', content: { subheading: 'Beauty, *unhurried*.', media: media('https://cdn/hero.jpg') } },
                { type: 'Footer', content: { phone: '555-0100' } },
            ], { siteName: 'Kayla Studio', logo: media('https://cdn/logo.png') }),
        }))
        expect(p.name).toBe('Kayla Studio')
        expect(p.bio).toBe('Beauty, unhurried.')
        expect(p.photos).toEqual(['https://cdn/hero.jpg'])
        expect(p.logo).toBe('https://cdn/logo.png')
        expect(p.phone).toBeNull()
        expect(p.published).toBe(true)

        const withContact = buildProfile(rows({ editor: builder([{ type: 'Contact', content: { phone: '555-0100', instagram: '@kayla' } }]) }))
        expect(withContact.phone).toBe('555-0100')
        expect(withContact.sameAs).toEqual(['https://instagram.com/kayla'])
    })

    it('is unpublished when the business turned its site off', () => {
        const p = buildProfile(rows({ business: { ...rows().business, published_site: false }, editor: builder([]) }))
        expect(p.published).toBe(false)
    })

    it('is thin with no bio, no services and no photo', () => {
        expect(isThin(buildProfile(rows({ editor: builder([]) })))).toBe(true)
        expect(isThin(buildProfile(rows({ editor: builder([]), services: [{ name: 'Retwist' }] })))).toBe(false)
        expect(isThin(buildProfile(rows({ editor: builder([]), marketplaceBio: 'Locs since 2015.' })))).toBe(false)
    })
})

describe('clip', () => {
    it('cuts at a word', () => {
        expect(clip('one two three four', 12)).toBe('one two…')
        expect(clip('short', 12)).toBe('short')
    })
})
