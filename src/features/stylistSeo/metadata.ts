import type { Metadata } from 'next'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '@/lib/seo/metadata'
import { clip, isThin, type StylistProfile } from './profile'

const place = (p: StylistProfile) => (p.city ? (p.state ? `${p.city}, ${p.state}` : p.city) : null)

/**
 * "{Name} | {Specialty} in {City}: Book Online", using only what the stylist
 * entered. Without a specialty or city it drops that part, and it drops parts
 * (specialty first) to stay within 60 characters.
 */
export function stylistTitle(p: StylistProfile): string {
    const where = place(p)
    const options = [
        p.specialty && where ? `${p.name} | ${p.specialty} in ${where}: Book Online` : null,
        p.specialty && p.city && p.state ? `${p.name} | ${p.specialty} in ${p.city}: Book Online` : null,
        where ? `${p.name} | Book Online in ${where}` : null,
        p.specialty ? `${p.name} | ${p.specialty}: Book Online` : null,
        `${p.name} | Book Online`,
    ].filter((t): t is string => !!t)
    return options.find(t => t.length <= MAX_TITLE_LENGTH) ?? options[options.length - 1]
}

/** Their bio; without one, the services they listed (never made-up copy). */
export function stylistDescription(p: StylistProfile): string {
    if (p.bio) return clip(p.bio, MAX_DESCRIPTION_LENGTH)
    const where = place(p)
    const names = p.serviceNames.slice(0, 3)
    const list = names.length === 0 ? ''
        : names.length === 1 ? names[0]
            : `${names.slice(0, -1).join(', ')}${p.serviceNames.length > 3 ? ', ' : ' and '}${names[names.length - 1]}${p.serviceNames.length > 3 ? ' and more' : ''}`
    const text = list
        ? `Book ${list} with ${p.name}${where ? ` in ${where}` : ''} online.`
        : `Book with ${p.name}${where ? ` in ${where}` : ''} online.`
    return clip(text, MAX_DESCRIPTION_LENGTH)
}

/** Metadata for the home page of a stylist's site. `url` is its own address (the canonical). */
export function stylistMetadata(p: StylistProfile, url: string): Metadata {
    const title = stylistTitle(p)
    const description = stylistDescription(p)
    // A photo of their work first, else their logo. No AfroAllure image on their links.
    const image = p.photos[0] ?? p.logo
    return {
        title: { absolute: title },
        description,
        alternates: { canonical: url },
        openGraph: { type: 'website', siteName: p.name, title, description, url, ...(image ? { images: [image] } : {}) },
        twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
        // Thin pages stay out of search results, but their links are still followed.
        ...(isThin(p) ? { robots: { index: false, follow: true } } : {}),
    }
}

const HAIR = /braid|loc|twist|natural hair|wig|extension|relax|hair|silk press/i
const NAILS = /nail/i

/**
 * schema.org LocalBusiness from entered fields only. Only city and state:
 * many stylists work from home, so no street address. A phone only when the
 * site's Contact section shows one. No ratings or reviews: Google ignores
 * review stars a business shows about itself, and this must not look like it
 * claims any.
 */
export function localBusinessLd(p: StylistProfile, url: string): Record<string, unknown> {
    const type = !p.specialty ? 'LocalBusiness' : HAIR.test(p.specialty) ? 'HairSalon' : NAILS.test(p.specialty) ? 'NailSalon' : 'BeautySalon'
    const images = p.photos.slice(0, 3)
    return {
        '@type': type,
        '@id': `${url.replace(/\/$/, '')}/#business`,
        name: p.name,
        url,
        ...(p.bio ? { description: clip(p.bio, 300) } : {}),
        ...(images.length ? { image: images } : {}),
        ...(p.logo ? { logo: p.logo } : {}),
        ...(p.city ? { address: { '@type': 'PostalAddress', addressLocality: p.city, ...(p.state ? { addressRegion: p.state } : {}) } } : {}),
        ...(p.phone ? { telephone: p.phone } : {}),
        ...(p.sameAs.length ? { sameAs: p.sameAs } : {}),
        ...(p.serviceNames.length ? {
            hasOfferCatalog: {
                '@type': 'OfferCatalog',
                name: 'Services',
                itemListElement: p.serviceNames.slice(0, 20).map(name => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name } })),
            },
        } : {}),
    }
}
