// What search engines and link previews learn about a stylist's booking site:
// only what the stylist entered. Nothing is invented: a missing specialty,
// city or bio is left out, never guessed. Pure; the loader is in ./load.ts.

import { parseSiteData } from '@/features/siteBuilder/siteData'
import { sanitizePage } from '@/features/builder/page'

export interface StylistProfile {
    businessId: string
    urlName: string
    /** The name the site shows (the builder's "Name on your website", else the account name). */
    name: string
    /** The specialty picked at onboarding; null when not set or "Other". */
    specialty: string | null
    city: string | null
    /** Two-letter state, when entered. */
    state: string | null
    /** Bio the stylist wrote, as plain text ('' when there isn't one). */
    bio: string
    serviceNames: string[]
    /** https image URLs the stylist uploaded, in page order. */
    photos: string[]
    logo: string | null
    /** Only when the site's Contact section shows it. */
    phone: string | null
    /** Social profile links shown in the site's Contact section. */
    sameAs: string[]
    /** Whether the public site renders (the same rules as the page). */
    published: boolean
}

export interface ProfileRows {
    business: {
        business_id: string
        business_name: string
        url_name: string
        published_site: boolean | null
        account_settings: unknown
    }
    editor: { type: string | null; site_data?: unknown; builder_data?: unknown; section_data?: unknown; editor_data?: unknown } | null
    services: { name: string | null; photo_url?: string | null }[]
    marketplaceBio: string | null
}

/**
 * Plain text from what a stylist typed: drops the builder's *accent* stars and
 * common Markdown (**bold**, _italic_, [links](url), # headings, `code`),
 * and collapses whitespace. "Beauty, *unhurried*." → "Beauty, unhurried."
 */
export function plainText(text: string): string {
    return text
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^\s{0,3}#{1,6}\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/(\*\*|__)(.+?)\1/g, '$2')
        .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, '$1$2')
        .replace(/(^|[^\w_])_([^_\n]+)_(?!\w)/g, '$1$2')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
}

/** Shortened at a word to fit `max` characters, with an ellipsis when cut. */
export function clip(text: string, max: number): string {
    if (text.length <= max) return text
    const cut = text.slice(0, max - 1)
    const atWord = cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(max * 0.6)))
    return `${atWord.replace(/[\s,;:.–—-]+$/, '')}…`
}

type Media = { url?: unknown; kind?: unknown } | null | undefined
const imageUrl = (m: Media): string | null =>
    m && m.kind === 'image' && typeof m.url === 'string' && /^https:\/\//.test(m.url) ? m.url : null
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Every uploaded photo in a builder section, in the order it appears. */
function sectionPhotos(content: Record<string, unknown>): string[] {
    const list: Media[] = [
        content.media as Media, content.media2 as Media, content.media3 as Media,
        ...((Array.isArray(content.slides) ? content.slides : []) as Media[]),
        ...((Array.isArray(content.photos) ? content.photos : []) as Media[]),
        content.before as Media, content.after as Media,
    ]
    return list.map(imageUrl).filter((u): u is string => !!u)
}

const SOCIAL_BASES: [key: string, base: string][] = [
    ['instagram', 'https://instagram.com/'],
    ['tiktok', 'https://www.tiktok.com/@'],
    ['facebook', 'https://facebook.com/'],
]
const handle = (v: string) => v.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?[^/]+\//, '').replace(/[/?#].*$/, '')
const socialUrl = (v: string, base: string) => (/^https:\/\//.test(v.trim()) ? v.trim() : `${base}${handle(v)}`)

export function buildProfile({ business, editor, services, marketplaceBio }: ProfileRows): StylistProfile {
    const settings = (business.account_settings ?? {}) as Record<string, any>
    const address = (settings.business_address ?? {}) as Record<string, unknown>
    // "I travel to clients" means there's no place to show.
    const travels = !!address.no_address
    const specialty = str(settings.specialty)

    let name = business.business_name.trim()
    let bio = ''
    let photos: string[] = []
    let logo: string | null = null
    let phone: string | null = null
    let sameAs: string[] = []
    let published = false

    const type = editor?.type ?? null
    if (type === 'BUILDER') {
        const clean = sanitizePage(editor?.builder_data)
        published = !!business.published_site && clean.ok
        if (clean.ok) {
            const root = clean.page.root.props as Record<string, unknown>
            name = str(root.siteName) || name
            logo = imageUrl(root.logo as Media)
            const contentOf = (t: string) => clean.page.content.filter(s => s.type === t).map(s => (s.props.content ?? {}) as Record<string, unknown>)
            bio = [...contentOf('About').map(c => str(c.body)), ...contentOf('Hero').map(c => str(c.subheading))].find(Boolean) ?? ''
            photos = clean.page.content.flatMap(s => sectionPhotos((s.props.content ?? {}) as Record<string, unknown>))
            const contact = contentOf('Contact')[0]
            if (contact) {
                phone = str(contact.phone) || null
                sameAs = SOCIAL_BASES.filter(([k]) => str(contact[k])).map(([k, base]) => socialUrl(str(contact[k]), base))
            }
        }
    } else if (type === 'TEMPLATE') {
        const raw = editor?.site_data as { templateId?: unknown } | null | undefined
        published = !!business.published_site && typeof raw?.templateId === 'string'
        const site = parseSiteData(editor?.site_data)
        bio = str(site.content.bio) || str(site.content.tagline)
        photos = [site.media.cover, ...site.media.gallery, site.media.about].map(m => imageUrl(m as Media)).filter((u): u is string => !!u)
        logo = imageUrl(site.media.logo as Media)
    } else if (type === 'SECTIONS') {
        published = true
    } else if (type) {
        // The original Puck editor: the page renders whenever it has content.
        published = !!editor?.editor_data
    }

    bio = plainText(bio || str(marketplaceBio))
    const servicePhotos = services.map(s => (/^https:\/\//.test(s.photo_url ?? '') ? s.photo_url! : null)).filter((u): u is string => !!u)

    return {
        businessId: business.business_id,
        urlName: business.url_name,
        name: plainText(name),
        specialty: specialty && specialty.toLowerCase() !== 'other' ? specialty : null,
        city: !travels && str(address.city) ? str(address.city) : null,
        state: !travels && str(address.city) && /^[a-z]{2}$/i.test(str(address.state)) ? str(address.state).toUpperCase() : null,
        bio,
        serviceNames: services.map(s => str(s.name)).filter(Boolean),
        photos: [...new Set([...photos, ...servicePhotos])],
        logo,
        phone,
        sameAs: [...new Set(sameAs)],
        published,
    }
}

/** Too little on the page to be worth a search result: no bio, no services and no photo. */
export const isThin = (p: StylistProfile) => !p.bio && p.serviceNames.length === 0 && p.photos.length === 0
