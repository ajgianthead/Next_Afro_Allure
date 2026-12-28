'use client'

// The six templates as starter pages for the builder, and the conversion of a
// template site (web_editors.site_data) into a builder page. Built in the
// browser: section definitions are client modules.

import type { SiteData, SiteInfo, SiteMedia } from '@/features/siteBuilder/siteData'
import { contactLinks } from '@/features/siteBuilder/siteData'
import { resolveTheme, templateMeta, type SiteTheme, type TemplateId } from '@/features/siteBuilder/themes'
import { DEFAULT_THEME, newSectionProps, type BuilderData } from './config'
import { SECTION_BY_TYPE } from './sections'
import { DEFAULT_STYLE, layoutTier, type SectionAnimation, type SectionStyle, type SectionType, type SiteThemeProps, type TextStyle } from './types'
import { basicAnimation } from './animation/presets'

interface PresetSection {
    type: SectionType
    layout: number
    content?: Record<string, unknown>
    /** Style tweaks; gets the resolved theme for color choices. */
    style?: (theme: SiteTheme) => Partial<SectionStyle>
    animation?: Partial<SectionAnimation>
}

/** Everything a preset can fill in from the business and its old template site. */
interface Fill {
    info: SiteInfo | null
    site: SiteData | null
}

const firstSentence = (text: string) => text.split(/(?<=[.!?])\s/)[0] ?? ''
const inverted = (): Partial<SectionStyle> => ({ invert: true })
const tinted = (): Partial<SectionStyle> => ({ tint: true })
/** The old templates' Book band: the accent color, or the text color for the dark ones. */
const accentBand = (): Partial<SectionStyle> => ({ accentBg: true, tint: false })
const darkBand = (): Partial<SectionStyle> => ({ invert: true, tint: false })
/** The template's headline look on the hero. */
const headline = (heading: TextStyle, more?: (t: SiteTheme) => Partial<SectionStyle>) => (t: SiteTheme): Partial<SectionStyle> => {
    const extra = more?.(t) ?? {}
    return { ...extra, text: { ...(extra.text ?? {}), heading } }
}
/** The template's accent block (Rouge Maison's cover); follows the theme's colors. */
const accentBlock = (): Partial<SectionStyle> => ({ accentBg: true })

function hero(f: Fill, eyebrow: (place: string | null) => string, primary: string, secondary: string, layout: number, extra?: Partial<PresetSection>): PresetSection {
    const bio = f.site?.content.bio || ''
    return {
        type: 'Hero',
        layout,
        content: {
            eyebrow: eyebrow(f.info?.place ?? null),
            heading: f.site?.content.tagline || '',
            subheading: bio ? firstSentence(bio) : '',
            primary: { label: primary, href: 'book' },
            secondary: { label: f.info && !f.info.services.length ? '' : secondary, href: '#services' },
            media: f.site?.media.cover ?? null,
            media2: f.site?.media.gallery[0] ?? null,
            media3: f.site?.media.gallery[1] ?? null,
            slides: f.site?.media.gallery.slice(0, 4) ?? [],
        },
        ...extra,
    }
}

const services = (layout: number, eyebrow: string, heading: string, extra?: Partial<PresetSection>): PresetSection =>
    ({ type: 'Services', layout, content: { eyebrow, heading }, ...extra })
const gallery = (f: Fill, layout: number, eyebrow: string, heading: string, extra?: Partial<PresetSection>): PresetSection =>
    ({ type: 'Gallery', layout, content: { eyebrow, heading, photos: f.site?.media.gallery ?? [] }, ...extra })
const about = (f: Fill, layout: number, eyebrow: string, extra?: Partial<PresetSection>): PresetSection =>
    ({ type: 'About', layout, content: { eyebrow, heading: '', body: f.site?.content.bio ?? '', media: f.site?.media.about ?? f.site?.media.cover ?? null }, ...extra })
const reviews = (layout: number, eyebrow: string, heading = 'What clients say', extra?: Partial<PresetSection>): PresetSection =>
    ({ type: 'Reviews', layout, content: { eyebrow, heading }, ...extra })
const hours = (eyebrow: string, heading = 'Hours & policies', extra?: Partial<PresetSection>): PresetSection =>
    ({ type: 'Hours', layout: 1, content: { eyebrow, heading }, ...extra })
const bookBand = (heading: string, extra?: Partial<PresetSection>): PresetSection =>
    ({ type: 'BookNow', layout: 1, content: { heading }, ...extra })

function socials(f: Fill) {
    const links = f.site ? contactLinks(f.site.content) : []
    return links.filter(l => l.label === 'Instagram' || l.label === 'TikTok').map(l => ({ kind: l.label === 'Instagram' ? 'instagram' : 'tiktok', url: l.href }))
}
const navbar = (f: Fill, layout: number): PresetSection => ({ type: 'Navbar', layout, content: { socials: socials(f) } })
const footer = (f: Fill, layout: number, extra?: Partial<PresetSection>): PresetSection => ({
    type: 'Footer',
    layout,
    content: { phone: f.site?.content.phone ?? '', email: f.site?.content.email ?? '', socials: socials(f), photos: (f.site?.media.gallery ?? []).slice(0, 6) },
    ...extra,
})

/** Each template as a list of sections and layouts, matching the old template's order and look. */
const PRESETS: Record<TemplateId, (f: Fill) => PresetSection[]> = {
    'maison-tresse': f => [
        navbar(f, 2),
        hero(f, p => (p ? `Atelier · ${p}` : 'By appointment'), 'Reserve a chair', 'View services', 2, { style: headline({ size: 84, weight: 400, leading: 1.02 }) }),
        services(1, 'The menu', 'Services'),
        gallery(f, 9, 'Portfolio', 'Recent work', { style: tinted }),
        about(f, 2, 'The artist'),
        reviews(1, 'Kind words', undefined, { style: tinted }),
        hours('Visit'),
        bookBand('Your chair is waiting.', { style: darkBand }),
        footer(f, 1),
    ],
    'fade-house': f => [
        navbar(f, 9),
        hero(f, p => p ?? 'Book your cut', 'Book now', 'Prices', 5, { style: headline({ size: 96, weight: 400, case: 'upper', leading: 0.92, tracking: 0.01 }) }),
        services(14, 'The menu', 'Cuts & prices'),
        gallery(f, 1, 'Fresh', 'Recent cuts', { style: tinted }),
        about(f, 2, 'The barber'),
        reviews(2, 'Word on the street', 'Reviews'),
        hours('Pull up', 'Hours & shop rules', { style: tinted }),
        bookBand('Next chair’s open.', { style: accentBand }),
        footer(f, 17),
    ],
    'atelier-clair': f => [
        navbar(f, 1),
        hero(f, p => p ?? 'Welcome', 'Book an appointment', 'Explore services', 6, { style: headline({ size: 68, weight: 500, leading: 1.05 }) }),
        services(4, 'Services', 'What we offer'),
        gallery(f, 1, 'Portfolio', 'Recent work'),
        about(f, 2, 'About', { style: tinted }),
        reviews(2, 'Reviews'),
        hours('Visit'),
        bookBand('Take a little time for you.', { style: accentBand }),
        footer(f, 2),
    ],
    'rouge-maison': f => [
        navbar(f, 1),
        hero(f, () => '', 'Book a session', 'View services', 2, { style: headline({ size: 96, weight: 700, italic: true, leading: 0.95 }, accentBlock) }),
        services(14, 'The edit', 'Services'),
        gallery(f, 11, 'Lookbook', 'The looks', { style: tinted }),
        about(f, 3, 'Behind the brush'),
        reviews(1, 'In their words', undefined, { style: tinted }),
        hours('Details', 'Hours & policies'),
        bookBand('Your close-up awaits.', { style: darkBand }),
        footer(f, 1),
    ],
    'coil-crown': f => [
        navbar(f, 1),
        hero(f, p => p ?? 'Crowns by appointment', 'Book your crown', 'See services', 11, { style: headline({ size: 84, weight: 400, leading: 1 }) }),
        services(4, 'Services', 'The menu', { style: tinted }),
        gallery(f, 9, 'Portfolio', 'Crowns we love'),
        about(f, 2, 'Your loctician', { style: tinted }),
        reviews(2, 'Love notes', 'From the chair'),
        hours('Visit'),
        bookBand('Let’s grow something beautiful.', { style: accentBand }),
        footer(f, 2),
    ],
    quickstart: f => [
        navbar(f, 1),
        hero(f, p => p ?? 'Book online', 'Book an appointment', 'Services', 6, { style: headline({ size: 60, weight: 700 }) }),
        services(4, 'Services', 'Services & prices', { style: tinted }),
        gallery(f, 1, 'Gallery', 'My work'),
        about(f, 2, 'About me', { style: tinted }),
        reviews(2, 'Reviews'),
        hours('Visit', 'Hours, location & policies', { style: tinted }),
        bookBand('Ready when you are.', { style: accentBand }),
        footer(f, 1),
    ],
}

/** Text looks a whole template shares (Fade House's capitals). */
const TEMPLATE_TEXT: Partial<Record<TemplateId, Record<string, TextStyle>>> = {
    'fade-house': { heading: { case: 'upper' } },
}

/** Sections whose builder isn't available yet are left out; they appear once added. */
function build(list: PresetSection[], theme: SiteTheme, idPrefix: string, shared: Record<string, TextStyle> = {}): BuilderData['content'] {
    return list.flatMap((s, i) => {
        const def = SECTION_BY_TYPE[s.type]
        if (!def) return []
        const base = newSectionProps(def)
        // Empty strings/arrays leave the section's own default (and its fallbacks to the business's details).
        const content = Object.fromEntries(Object.entries(s.content ?? {}).filter(([, v]) => v !== '' && v !== null && !(Array.isArray(v) && v.length === 0)))
        return [{
            type: s.type,
            props: {
                id: `${s.type}-${idPrefix}-${i}`,
                ...base,
                layout: s.layout,
                content: { ...(base.content as object), ...content },
                style: (() => {
                    const own = s.style?.(theme) ?? {}
                    const text = { ...shared, ...(own.text ?? {}) }
                    for (const role of Object.keys(shared)) if (own.text?.[role]) text[role] = { ...shared[role], ...own.text[role] }
                    return { ...base.style, ...own, text: { ...base.style.text, ...text } }
                })(),
                animation: { ...base.animation, ...(s.animation ?? {}) },
            },
        }]
    }) as unknown as BuilderData['content']
}

function themeProps(templateId: TemplateId, site: SiteData | null): SiteThemeProps {
    return {
        ...DEFAULT_THEME,
        templateId,
        scheme: site?.templateId === templateId ? site.scheme : '',
        customColors: site?.templateId === templateId ? site.customColors : null,
        fontPairing: site?.templateId === templateId ? site.fontPairing : '',
        logo: (site?.media.logo ?? null) as SiteMedia | null,
        bookingMatchesSite: site?.bookingMatchesSite ?? true,
    }
}

/** A template's starter page, filled with the business's details (and its template site's text and photos, if any). */
export function presetPage(templateId: TemplateId, info: SiteInfo | null = null, site: SiteData | null = null): BuilderData {
    const root = themeProps(templateId, site)
    const theme = resolveTheme(root.templateId, root.scheme, root.customColors, root.fontPairing)
    return {
        root: { props: root },
        content: build(PRESETS[templateId]?.(({ info, site })) ?? PRESETS.quickstart({ info, site }), theme, templateId, TEMPLATE_TEXT[templateId]),
        zones: {},
    } as unknown as BuilderData
}

/** A template site (site_data) as a builder page: the same template's starter page with its colors, fonts, text and photos. */
export function templateToBuilder(site: SiteData, info: SiteInfo | null = null): BuilderData {
    return presetPage(templateMeta(site.templateId).id, info, site)
}

export const PRESET_IDS = Object.keys(PRESETS) as TemplateId[]

// ─── Luxury starters ─────────────────────────────────────────────────────────
// Builder-only starting points on the Maison Tresse style (square corners,
// capital buttons) with a luxury scheme, fonts and slow, editorial motion.

export const LUXURY_STARTER_IDS = ['soleil', 'velour', 'noir-atelier', 'ivory-maison'] as const
export type LuxuryStarterId = typeof LUXURY_STARTER_IDS[number]
export type StarterId = TemplateId | LuxuryStarterId

export interface StarterMeta {
    id: StarterId
    name: string
    tagline: string
    /** Uses Growth layouts and motion. */
    growth?: boolean
}

export const LUXURY_STARTERS: StarterMeta[] = [
    { id: 'soleil', name: 'Soleil', tagline: 'Warm and bright: sand, terracotta and a script accent', growth: true },
    { id: 'velour', name: 'Velour', tagline: 'Night glam: plum, rose gold and a signature name', growth: true },
    { id: 'noir-atelier', name: 'Noir Atelier', tagline: 'Dark luxury: noir, ivory and champagne gold', growth: true },
    { id: 'ivory-maison', name: 'Ivory Maison', tagline: 'Light luxury: ivory, espresso and bronze', growth: true },
]

export const isLuxuryStarter = (id: string): id is LuxuryStarterId => (LUXURY_STARTER_IDS as readonly string[]).includes(id)

/** Style pieces the luxury starters share. */
const outlineButtons = (size: 'sm' | 'md' | 'lg' = 'md'): Partial<SectionStyle> => ({ buttons: { style: 'outline', size, icon: 'none' } })
const roomy = (width: SectionStyle['spacing']['width'] = 'wide', extra: Partial<SectionStyle['spacing']> = {}): SectionStyle['spacing'] =>
    ({ ...DEFAULT_STYLE.spacing, top: 'xl', bottom: 'xl', width, ...extra })
const slow = (entrance: SectionAnimation['entrance'], more: Partial<SectionAnimation> = {}): Partial<SectionAnimation> =>
    ({ entrance, duration: 1000, easing: 'smooth', stagger: 120, ...more })

/** The business's photos as lookbook looks (names and captions left for them to fill in). */
const looks = (f: Fill) => (f.site?.media.gallery ?? []).slice(0, 8).map(media => ({ media, title: '', caption: '' }))

function luxuryHero(f: Fill, layout: number, eyebrow: string, heading: string, primary: string, style: () => Partial<SectionStyle>): PresetSection {
    const base = hero(f, () => eyebrow, primary, '', layout)
    return {
        ...base,
        content: { ...base.content, heading: f.site?.content.tagline || heading, secondary: { label: '', href: '#services' } },
        style,
        animation: slow('lines', { ambient: 'kenburns' }),
    }
}

/** Photos for layouts that show several (gallery first, then the cover and about photo). */
const allPhotos = (f: Fill): SiteMedia[] => [...(f.site?.media.gallery ?? []), f.site?.media.cover, f.site?.media.about].filter((m): m is SiteMedia => !!m)
const pill = (size: 'sm' | 'md' | 'lg' = 'md'): Partial<SectionStyle> => ({ buttons: { style: 'pill', size, icon: 'none' } })

const LUXURY: Record<LuxuryStarterId, { base?: TemplateId; theme: Partial<SiteThemeProps>; sections: (f: Fill) => PresetSection[] }> = {
    soleil: {
        base: 'atelier-clair',
        theme: { scheme: 'sand-terracotta', fontPairing: 'prata-figtree', accentWords: 'script-color', smoothScroll: true, radius: 22, buttonRadius: 999, buttonCase: 'none' },
        sections: f => [
            { ...navbar(f, 1), style: () => pill('sm'), animation: { entrance: 'fade' } },
            {
                ...hero(f, p => (p ? `Studio · ${p}` : 'By appointment'), 'Book your appointment', 'See services', 21),
                content: { ...hero(f, () => '', '', '', 21).content, eyebrow: f.info?.place ? `Studio · ${f.info.place}` : 'By appointment', heading: f.site?.content.tagline || 'Your *glow*, by appointment.', primary: { label: 'Book your appointment', href: 'book' }, secondary: { label: 'See services', href: '#services' } },
                style: () => ({ ...pill('lg'), spacing: { ...DEFAULT_STYLE.spacing, top: 'l', bottom: 'xl', width: 'wide' }, text: { heading: { size: 76, weight: 400, leading: 1.02 } } }),
                animation: slow('words-blur', { ambient: 'kenburns' }),
            },
            { type: 'Marquee', layout: 2, content: { separator: 'sparkle', speed: 34 }, animation: { entrance: 'fade' } },
            about(f, 22, 'Meet your stylist', { style: () => ({ ...pill('md'), spacing: roomy('wide') }), animation: slow('soft-rise') }),
            services(21, 'The menu', 'Services & *pricing*', { style: () => ({ ...pill('sm'), tint: true, spacing: roomy('wide') }), animation: slow('rise-3d', { target: 'items', stagger: 90 }) }),
            { ...gallery(f, 22, 'Portfolio', 'Recent *work*'), style: () => ({ spacing: roomy('wide') }), animation: slow('arch-reveal', { target: 'items', hover: 'zoom' }) },
            reviews(22, 'Kind words', 'In their *words*', { style: () => ({ tint: true, spacing: roomy('wide') }), animation: slow('scale-up', { target: 'items', stagger: 100 }) }),
            hours('Visit', 'Hours & *location*', { style: () => ({ spacing: roomy('normal') }) }),
            bookBand('Ready to *glow*?', { layout: 24, style: () => ({ ...pill('lg'), spacing: roomy('wide') }), animation: slow('fade-up') }),
            footer(f, 2, { style: () => ({ ...pill('sm'), spacing: { ...DEFAULT_STYLE.spacing, border: true } }), animation: { entrance: 'fade' } }),
        ],
    },
    velour: {
        theme: { scheme: 'plum-rose', fontPairing: 'yeseva-jost', accentWords: 'script-color', nameScript: true, smoothScroll: true, intro: 'name', viewCursor: true, radius: 6, buttonRadius: 999, buttonCase: 'uppercase' },
        sections: f => [
            { ...navbar(f, 9), style: () => pill('sm'), animation: { entrance: 'fade' } },
            {
                ...luxuryHero(f, 24, f.info?.place ? `Glam studio · ${f.info.place}` : 'Glam studio', 'Made for your *moment*.', 'Book now', () => ({ ...pill('lg'), text: { heading: { size: 84, weight: 400, leading: 0.98 } } })),
                animation: slow('lines', { ambient: 'kenburns' }),
            },
            { type: 'Statement', layout: 10, content: { eyebrow: 'The experience' }, style: () => ({ spacing: roomy('wide') }), animation: slow('words-blur') },
            about(f, 23, 'Behind the chair', { style: () => ({ ...pill('md'), spacing: roomy('wide') }), animation: slow('soft-rise') }),
            services(22, 'The menu', 'Services', { style: () => ({ tint: true, spacing: roomy('wide') }), animation: slow('fade-up', { target: 'items', stagger: 80, hover: 'shine' }) }),
            { ...gallery(f, 23, 'Portfolio', 'The *looks*'), style: () => ({ spacing: roomy('wide') }), animation: slow('curtain', { target: 'items' }) },
            { type: 'Marquee', layout: 3, content: { separator: 'star', speed: 40 }, animation: { entrance: 'fade' } },
            { ...reviews(24, 'Kind words', 'Loved by *you*'), content: { eyebrow: 'Kind words', heading: 'Loved by *you*', photos: allPhotos(f).slice(-1) }, animation: slow('blur-in') },
            bookBand('Your chair is *waiting*.', { layout: 23, content: { heading: 'Your chair is *waiting*.', media: f.site?.media.cover ?? null }, style: () => ({ spacing: roomy('wide') }), animation: slow('scale-up') }),
            footer(f, 7, { style: () => ({ spacing: { ...DEFAULT_STYLE.spacing, border: true, dividerTop: 'line' } }), animation: { entrance: 'fade' } }),
        ],
    },
    'noir-atelier': {
        theme: { scheme: 'noir-champagne', fontPairing: 'bodoni-jost', accentWords: 'both', smoothScroll: true, intro: 'name', viewCursor: true },
        sections: f => [
            { ...navbar(f, 9), style: () => outlineButtons('sm'), animation: { entrance: 'fade' } },
            luxuryHero(f, 5, f.info?.place ? `Atelier · ${f.info.place}` : 'By appointment only', 'Beauty, *unhurried*.', 'Reserve',
                () => ({ ...outlineButtons('lg'), text: { heading: { size: 104, weight: 400, leading: 0.95, tracking: -0.02 }, eyebrow: { size: 12, tracking: 0.32 } } })),
            { type: 'Statement', layout: 10, content: { eyebrow: 'Our philosophy' }, style: () => ({ spacing: roomy('wide') }), animation: slow('fade-up') },
            about(f, 20, 'The artist', { style: () => ({ spacing: roomy('wide', { frame: true }), text: { heading: { italic: true } } }), animation: slow('soft-rise') }),
            services(15, 'The menu', 'Services', { style: () => ({ spacing: roomy('wide', { border: true }), tint: true, ...outlineButtons('sm'), text: { name: { size: 52, weight: 400 } } }), animation: slow('reveal-up') }),
            { type: 'Lookbook', layout: 1, content: { eyebrow: 'Portfolio', heading: 'Recent *work*', items: looks(f) }, style: () => ({ spacing: roomy('wide', { dividerTop: 'line' }) }), animation: slow('curtain', { hover: 'mono' }) },
            { type: 'Experience', layout: 5, style: () => ({ spacing: roomy('wide'), ...outlineButtons('md') }), animation: slow('fade-up') },
            reviews(1, 'Kind words', 'In their *words*', { style: () => ({ spacing: roomy('narrow'), tint: true, text: { quote: { size: 40, italic: true, font: 'heading', weight: 400 } } }), animation: slow('blur-in') }),
            { type: 'BookNow', layout: 9, content: { heading: 'Your chair is *waiting*.', text: '', media: f.site?.media.about ?? f.site?.media.cover ?? null },
                style: () => ({ ...outlineButtons('lg'), background: { kind: 'solid', pattern: 'grain' }, text: { heading: { size: 72, weight: 400 } } }), animation: slow('words', { scroll: 'parallax-slow' }) },
            footer(f, 7, { style: () => ({ spacing: { ...DEFAULT_STYLE.spacing, border: true, dividerTop: 'line' } }), animation: { entrance: 'fade' } }),
        ],
    },
    'ivory-maison': {
        theme: { scheme: 'ivory-bronze', fontPairing: 'cormorant-montserrat', accentWords: 'italic', smoothScroll: true },
        sections: f => [
            { ...navbar(f, 14), style: () => outlineButtons('sm'), animation: { entrance: 'fade' } },
            luxuryHero(f, 14, 'Welcome', 'Where care becomes *ritual*.', 'Book an appointment',
                () => ({ ...outlineButtons('lg'), spacing: { ...DEFAULT_STYLE.spacing, top: 'l', bottom: 'xl', width: 'wide' }, text: { heading: { size: 88, weight: 300, leading: 1 } } })),
            { type: 'Statement', layout: 3, content: { statement: 'Every appointment is [photo] unhurried. Every detail, *considered*.', media: f.site?.media.gallery[0] ?? null }, style: () => ({ spacing: roomy('wide') }), animation: slow('words') },
            about(f, 9, 'About', { style: () => ({ spacing: roomy('normal'), tint: true }), animation: slow('soft-rise') }),
            services(1, 'Services', 'The *menu*', { style: () => ({ spacing: roomy('narrow'), ...outlineButtons('sm') }), animation: slow('fade-up') }),
            { type: 'Lookbook', layout: 3, content: { eyebrow: 'Portfolio', heading: 'Recent *work*', items: looks(f) }, style: () => ({ spacing: roomy('wide', { frame: true }) }), animation: slow('curtain') },
            { type: 'Experience', layout: 2, style: () => ({ spacing: roomy('normal'), tint: true, ...outlineButtons('md') }), animation: slow('fade-up') },
            reviews(1, 'Kind words', 'In their *words*', { style: () => ({ spacing: roomy('narrow'), text: { quote: { size: 36, italic: true, font: 'heading', weight: 400 } } }), animation: slow('blur-in') }),
            hours('Visit', 'Hours & *location*', { style: () => ({ spacing: roomy('normal') }) }),
            bookBand('Take a little time for *you*.', { layout: 15, style: () => ({ ...outlineButtons('lg'), invert: true }), animation: slow('words') }),
            footer(f, 7, { style: () => ({ spacing: { ...DEFAULT_STYLE.spacing, border: true, dividerTop: 'line' } }), animation: { entrance: 'fade' } }),
        ],
    },
}

/** Any starter page: one of the six templates, or a luxury starter. */
export function starterPage(id: StarterId, info: SiteInfo | null = null, site: SiteData | null = null): BuilderData {
    if (!isLuxuryStarter(id)) return presetPage(id, info, site)
    const lux = LUXURY[id]
    const root: SiteThemeProps = {
        ...DEFAULT_THEME,
        templateId: lux.base ?? 'maison-tresse',
        scheme: '',
        customColors: null,
        fontPairing: '',
        logo: (site?.media.logo ?? null) as SiteMedia | null,
        bookingMatchesSite: site?.bookingMatchesSite ?? true,
        radius: 0,
        buttonRadius: 0,
        buttonCase: 'uppercase',
        ...lux.theme,
    }
    const theme = resolveTheme(root.templateId, root.scheme, root.customColors, root.fontPairing)
    return {
        root: { props: root },
        content: build(lux.sections({ info, site }), theme, id),
        zones: {},
    } as unknown as BuilderData
}

// ─── The default starting page ───────────────────────────────────────────────

/** New sites start from this starter. */
export const DEFAULT_STARTER: LuxuryStarterId = 'soleil'

/** For Starter: the every-plan layout each Growth layout of the default page becomes. */
const BASIC_SWAP: Partial<Record<SectionType, number>> = { Hero: 2, About: 2, Services: 4, Gallery: 1, Reviews: 2, BookNow: 1, Marquee: 2 }

/**
 * The page a new site opens with: Soleil. On Starter, the same colors, fonts
 * and sections with every-plan layouts and basic motion, so it can be
 * published as is.
 */
export function defaultPage(info: SiteInfo | null = null, plan: 'STARTER' | 'GROWTH' = 'GROWTH'): BuilderData {
    const page = starterPage(DEFAULT_STARTER, info, null)
    if (plan === 'GROWTH') return page
    const root = { ...(page.root.props as SiteThemeProps), smoothScroll: false, intro: 'none' as const, viewCursor: false }
    const content = (page.content as unknown as { type: SectionType; props: { layout: number; animation: SectionAnimation } }[]).map(sec => ({
        ...sec,
        props: {
            ...sec.props,
            layout: layoutTier(sec.props.layout, sec.type) === 'pro' ? BASIC_SWAP[sec.type] ?? 1 : sec.props.layout,
            animation: basicAnimation(sec.props.animation),
        },
    }))
    return { ...page, root: { props: root }, content } as unknown as BuilderData
}
