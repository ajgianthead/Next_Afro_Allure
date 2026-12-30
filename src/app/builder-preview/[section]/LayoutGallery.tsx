'use client'

import { SectionRender, newSectionProps, DEFAULT_THEME } from '@/features/builder/config'
import { BuilderRoot } from '@/features/builder/render/BuilderRoot'
import { SAMPLE_METADATA, SAMPLE_PHOTOS } from '@/features/builder/sample'
import type { SiteInfo } from '@/features/siteBuilder/siteData'
import { SECTIONS } from '@/features/builder/sections'
import { WIREFRAME_SECTIONS } from '@/features/builder/wireframes'
import type { TemplateId } from '@/features/siteBuilder/themes'

/** Sample content for a section: its defaults with photos filled in. */
const NL = String.fromCharCode(10)

function sampleContent(type: string, base: Record<string, unknown>): Record<string, unknown> {
    const p = SAMPLE_PHOTOS
    switch (type) {
        case 'Hero':
            return { ...base, eyebrow: 'Braids · Brooklyn', secondary: { label: 'View services', href: '#services' }, media: p.cover, media2: p.second, media3: p.third, slides: [p.video, ...p.gallery.slice(0, 2)], before: p.gallery[4], after: p.gallery[5] }
        case 'About':
            return { ...base, heading: 'Hi, I’m Kay', body: 'I’ve been braiding for eight years, first for friends and family, then from my own studio in Brooklyn.\n\nEvery style starts with healthy hair: gentle tension, clean parts and products that won’t weigh you down.', since: '2016', media: p.portrait, media2: p.gallery[1], media3: p.gallery[2], button: { label: 'Book with Kay', href: 'book' } }
        case 'Services':
            return { ...base, intro: 'Prices start at the amount shown; longer lengths cost more.', media: p.cover }
        case 'Gallery':
            return { ...base, photos: [p.gallery[0], p.video, ...p.gallery.slice(1), p.cover, p.second, p.third, p.portrait], captions: ['Knotless, waist length', 'Boho knotless', 'Silk press', 'Loc retwist', 'Feed-in cornrows', 'Kids braids'].join('\n'), button: { label: 'Follow on Instagram', href: 'https://instagram.com/kaysbraids' } }
        case 'Navbar':
            return { ...base, phone: '(718) 555-0142', announcement: { label: 'Refer a friend: you both get $10 off', href: 'book' }, socials: [{ kind: 'instagram', url: 'https://instagram.com/kaysbraids' }, { kind: 'tiktok', url: 'https://tiktok.com/@kaysbraids' }] }
        case 'Footer':
            return { ...base, tagline: 'Knotless braids, silk presses and loc care in Brooklyn.', phone: '(718) 555-0142', email: 'hello@kaysbraids.com', socials: [{ kind: 'instagram', url: 'https://instagram.com/kaysbraids' }, { kind: 'tiktok', url: 'https://tiktok.com/@kaysbraids' }], photos: p.gallery.slice(0, 6), legal: 'Licensed cosmetologist' }
        case 'Hours':
            return { ...base, parking: 'Free street parking on Bergen St.', gettingHere: 'Two blocks from the A/C at Nostrand Ave.', accessibility: 'Ground floor, no steps.', areas: ['Brooklyn', 'Queens', 'Lower Manhattan'].join(NL), media: p.second }
        case 'Offers':
            return { ...base, endsOn: '2026-12-31', media: p.cover, tiers: [{ title: 'Bronze', text: '5 visits: $10 off' }, { title: 'Silver', text: '10 visits: $25 off' }, { title: 'Gold', text: '20 visits: a free silk press' }] }
        case 'BookNow':
            return { ...base, eyebrow: 'Book online', secondary: { label: 'See services', href: '#services' }, phone: '(718) 555-0142', media: p.cover }
        case 'Policies':
            return { ...base, dos: ['Come with hair washed and detangled', 'Bring a scarf', 'Tell me about allergies'].join(NL), donts: ['Bring extra guests', 'Come more than 15 minutes late'].join(NL), extra: [{ title: 'Kids', text: 'Kids are welcome with an adult.' }] }
        case 'Reviews':
            return { ...base, minRating: 0, photos: p.gallery.slice(0, 4) }
        case 'Contact':
            return { ...base, phone: '(718) 555-0142', email: 'hello@kaysbraids.com', instagram: 'kaysbraids', tiktok: '@kaysbraids', media: p.portrait, faq: [{ q: 'Do you do house calls?', a: 'Not right now: appointments are at the studio.' }, { q: 'How early should I book?', a: 'Weekends fill up about two weeks ahead.' }] }
        case 'FAQ':
            return { ...base, media: p.portrait, items: [
                { q: 'How long do knotless braids take?', a: 'Five to seven hours depending on length and size.', topic: 'Services' },
                { q: 'Do I need to bring hair?', a: 'No, hair is included in the price.', topic: 'Services' },
                { q: 'Do you take a deposit?', a: 'Yes, $25 to hold your spot. It goes toward your total.', topic: 'Booking' },
                { q: 'Can I bring my kids?', a: 'Kids are welcome with an adult.', topic: 'Your visit' },
                { q: 'How should I come prepared?', a: 'Hair washed, detangled and blow-dried, please.', topic: 'Your visit' },
            ] }
        case 'Statement':
            return { ...base, eyebrow: 'Our philosophy', statement: 'Every appointment is [photo] unhurried. Every detail, *considered*.', attribution: 'Kay, founder', media: p.portrait, media2: p.gallery[2], button: { label: 'Book with Kay', href: 'book' } }
        case 'Lookbook':
            return { ...base, intro: 'A few favorites from this season.', items: [
                { media: p.gallery[0], title: 'Boho knotless', caption: 'Waist length · 6 hours' },
                { media: p.gallery[1], title: 'Silk press', caption: 'Shoulder length · 2 hours' },
                { media: p.cover, title: 'Goddess locs', caption: 'Mid-back · 5 hours' },
                { media: p.gallery[3], title: 'Feed-in cornrows', caption: 'Six rows · 2 hours' },
                { media: p.second, title: 'Loc retwist', caption: 'With style · 3 hours' },
                { media: p.third, title: 'Knotless bob', caption: 'Chin length · 4 hours' },
            ], button: { label: 'Book your look', href: 'book' } }
        case 'Experience':
            return { ...base, steps: (base.steps as { title: string; text: string }[]).map((st, i) => ({ ...st, time: ['15 min', '30 min', '4–6 hours', '20 min'][i] ?? '', media: [p.portrait, p.gallery[1], p.gallery[0], p.cover][i] ?? null })) }
        case 'Press':
            return { ...base, items: [
                { name: 'Essence', logo: null, quote: 'The most precise knotless braids in Brooklyn.', href: '' },
                { name: 'Allure', logo: null, quote: 'A studio that treats hair care as a ritual.', href: '' },
                { name: 'Refinery29', logo: null, quote: 'Worth the two-week wait.', href: '' },
                { name: 'Brooklyn Magazine', logo: null, quote: '', href: '' },
                { name: 'Mielle', logo: null, quote: '', href: '' },
            ] }
        case 'Transformations':
            return { ...base, pairs: [
                { before: p.gallery[4], after: p.gallery[5], caption: 'Knotless braids, waist length' },
                { before: p.second, after: p.cover, caption: 'Silk press and trim' },
                { before: p.gallery[2], after: p.gallery[3], caption: 'Loc retwist' },
            ] }
        case 'Team':
            return { ...base, intro: 'Three stylists, one standard.', members: [
                { name: 'Kay Johnson', role: 'Founder · Lead braider', bio: 'Eight years of knotless and boho braids. Gentle tension, clean parts.', media: p.portrait, instagram: '@kaysbraids' },
                { name: 'Amara Ellis', role: 'Loctician', bio: 'Starter locs, retwists and loc styling.', media: p.gallery[1], instagram: '' },
                { name: 'Jade Rivers', role: 'Silk press specialist', bio: 'Healthy heat and bouncy finishes.', media: p.gallery[2], instagram: '' },
                { name: 'Nia Brooks', role: 'Assistant stylist', bio: 'Wash, prep and kids styles.', media: p.third, instagram: '' },
            ] }
        case 'Video':
            return { ...base, eyebrow: 'In the studio', text: 'Six hours, one sitting: a full knotless install, sped up.', media: p.video, reels: [p.video, p.gallery[0], p.gallery[1], p.cover], button: { label: 'Book your install', href: 'book' } }
        case 'Marquee':
            return { ...base, photos: p.gallery.slice(0, 4) }
        default:
            return base
    }
}

export function LayoutGallery({ section, template, scheme, only, info }: { section: string; template?: string; scheme?: string; only?: number; info?: SiteInfo | null }) {
    const def = SECTIONS.find(s => s.type.toLowerCase() === section.toLowerCase() || s.wireframeId === section)
    if (!def) return <p style={{ padding: 24 }}>No section “{section}”. Try: {SECTIONS.map(s => s.wireframeId).join(', ')}</p>
    const names = WIREFRAME_SECTIONS.find(w => w.id === def.wireframeId)?.layouts ?? []
    const theme = { ...DEFAULT_THEME, templateId: (template as TemplateId) ?? DEFAULT_THEME.templateId, scheme: scheme ?? '' }
    const base = newSectionProps(def)
    const layouts = Array.from({ length: def.layouts.length }, (_, i) => i + 1).filter(n => !only || n === only)

    return (
        <BuilderRoot themeProps={theme} metadata={info ? { ...SAMPLE_METADATA, info } : SAMPLE_METADATA} editing={false}>
            {layouts.map(n => (
                <div key={n} data-layout={n}>
                    <div style={{ padding: '10px 20px', font: '600 13px system-ui', background: '#1a1818', color: '#fff', position: 'relative', zIndex: 5 }}>
                        {def.label} {n} · {names[n - 1]?.name ?? ''}
                    </div>
                    <SectionRender def={def} id={`preview-${n}`} props={{ ...base, layout: n, content: sampleContent(def.type, base.content as Record<string, unknown>) }} />
                    {/* Menu bars: a stand-in page below, so overlay bars have something to sit on. */}
                    {def.type === 'Navbar' && <div style={{ height: 240, background: `center/cover url(${SAMPLE_PHOTOS.cover.url})` }} />}
                </div>
            ))}
        </BuilderRoot>
    )
}
