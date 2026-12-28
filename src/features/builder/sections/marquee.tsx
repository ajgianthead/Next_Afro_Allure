'use client'

import { Fragment } from 'react'
import { MoveHorizontal } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder, useSection } from '../render/context'
import { cx, Media, Txt } from '../render/primitives'
import type { LayoutProps, SectionDefinition } from './types'

export interface MarqueeContent {
    /** Comma-separated; empty uses the service names. */
    items: string
    separator: 'star' | 'dot' | 'slash' | 'sparkle'
    /** Seconds for one loop. */
    speed: number
    photos: SiteMedia[]
}

const DEFAULT: MarqueeContent = { items: '', separator: 'sparkle', speed: 30, photos: [] }

const SEP: Record<MarqueeContent['separator'], string> = { star: '★', dot: '•', slash: '/', sparkle: '✦' }

function useItems(c: MarqueeContent): string[] {
    const { info } = useBuilder()
    const own = (c.items ?? '').split(',').map(s => s.trim()).filter(Boolean)
    const list = own.length ? own : info.services.map(s => s.name)
    return list.length ? list : ['Book online', 'By appointment', info.businessName]
}

/**
 * One scrolling line: the items twice for a seamless loop. Screen readers get
 * the list once; the moving copies are decoration.
 */
function Band({ c, size = 44, reverse, outline, className, photos }: { c: MarqueeContent; size?: number; reverse?: boolean; outline?: boolean; className?: string; photos?: (SiteMedia | null)[] }) {
    const items = useItems(c)
    const sep = SEP[c.separator] ?? '✦'
    const run = (dup: boolean) => (
        <span className={cx('flex items-center', dup && 'aa-marquee-dup')} aria-hidden>
            {items.map((t, i) => (
                <Fragment key={i}>
                    <Txt role="item" as="span" enter={false} defaults={{ font: 'heading', size, weight: 500, leading: 1 }} className={cx('whitespace-nowrap px-6', outline && 'aa-outline-text')}>{t}</Txt>
                    {photos?.length
                        ? <span className="mx-2 inline-block h-[0.9em] w-[1.4em] overflow-hidden rounded-full align-middle" style={{ fontSize: size }}><Media media={photos[i % photos.length]} label="a photo" className="h-full w-full" rounded={false} /></span>
                        : <span className="text-[color:var(--s-accent-text)]" style={{ fontSize: size * 0.55 }}>{sep}</span>}
                </Fragment>
            ))}
        </span>
    )
    return (
        <div className={cx('overflow-hidden', className)}>
            <span className="sr-only">{items.join(', ')}</span>
            <div className="aa-marquee" data-reverse={reverse ? '' : undefined} style={{ ['--aa-marquee-duration' as string]: `${Math.min(120, Math.max(8, c.speed || 30))}s` }}>
                {run(false)}{run(true)}
            </div>
        </div>
    )
}

// ─── Layouts ─────────────────────────────────────────────────────────────────

const Text = ({ content: c }: LayoutProps<MarqueeContent>) => <Band c={c} className="py-6" />

const Accent = ({ content: c }: LayoutProps<MarqueeContent>) => {
    const { palette: p } = useSection()
    return (
        <div style={{ background: p.accent, color: p.accentFg, ['--s-accent-text' as string]: p.accentFg }}>
            <Band c={c} size={30} className="py-4" />
        </div>
    )
}

/** Giant outlined words. Growth from here on. */
const Outline = ({ content: c }: LayoutProps<MarqueeContent>) => <Band c={c} size={110} outline className="py-8" />

/** Two lines moving opposite ways, the second outlined. */
const TwoWay = ({ content: c }: LayoutProps<MarqueeContent>) => (
    <div className="flex flex-col gap-2 py-6">
        <Band c={c} size={72} />
        <Band c={c} size={72} reverse outline />
    </div>
)

/** Two tilted ribbons crossing. */
const Ribbons = ({ content: c }: LayoutProps<MarqueeContent>) => {
    const { palette: p } = useSection()
    return (
        <div className="relative h-[220px] overflow-hidden @3xl:h-[260px]">
            <div className="absolute inset-x-[-5%] top-1/2 -translate-y-1/2 -rotate-[4deg] shadow-lg" style={{ background: p.fg, color: p.bg, ['--s-accent-text' as string]: p.accent }}>
                <Band c={c} size={30} className="py-4" />
            </div>
            <div className="absolute inset-x-[-5%] top-1/2 -translate-y-1/2 rotate-[3deg] shadow-lg" style={{ background: p.accent, color: p.accentFg, ['--s-accent-text' as string]: p.accentFg }}>
                <Band c={c} size={30} reverse className="py-4" />
            </div>
        </div>
    )
}

/** Words with small round photos between them. */
const WithPhotos = ({ content: c }: LayoutProps<MarqueeContent>) => {
    const { editing } = useBuilder()
    const photos = c.photos?.length ? c.photos : editing ? [null, null] : []
    return <Band c={c} size={64} className="py-8" photos={photos} />
}

const LAYOUTS: React.ComponentType<LayoutProps<MarqueeContent>>[] = [Text, Accent, Outline, TwoWay, Ribbons, WithPhotos]

export const MarqueeSection: SectionDefinition<MarqueeContent> = {
    type: 'Marquee',
    label: 'Scrolling band',
    description: 'A band of words (your services, or anything) scrolling across.',
    icon: MoveHorizontal,
    wireframeId: 'marquee',
    textRoles: [{ id: 'item', label: 'Words' }],
    fields: [
        { kind: 'text', key: 'items', label: 'Words', placeholder: 'Braids, Locs, Silk press', max: 300, help: 'Comma-separated. Empty uses your service names.' },
        { kind: 'select', key: 'separator', label: 'Between words', options: [{ value: 'sparkle', label: '✦ Sparkle' }, { value: 'star', label: '★ Star' }, { value: 'dot', label: '• Dot' }, { value: 'slash', label: '/ Slash' }] },
        { kind: 'number', key: 'speed', label: 'Seconds per loop', min: 8, max: 120, step: 2, help: 'Lower is faster.' },
        { kind: 'mediaList', key: 'photos', label: 'Photos (With photos)', max: 8 },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
    fullBleed: () => true,
    defaultStyle: { spacing: { top: 's', bottom: 's', width: 'wide', shadow: false, border: false, dividerTop: 'none', dividerBottom: 'none' } },
    defaultAnimation: { entrance: 'fade' },
}
