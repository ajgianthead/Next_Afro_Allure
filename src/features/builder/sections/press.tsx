'use client'

import { Newspaper } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder, useSection } from '../render/context'
import { cx, Item, Txt } from '../render/primitives'
import { EditorNote } from './shared'
import type { LayoutProps, SectionDefinition } from './types'

export interface PressItem {
    /** The publication, brand or partner ("Essence", "Mielle"). */
    name: string
    /** Their logo; without one the name is set in type. */
    logo: SiteMedia | null
    /** What they said, for the quote layouts. */
    quote: string
    /** A link to the feature (optional). */
    href: string
}

export interface PressContent {
    eyebrow: string
    heading: string
    items: PressItem[]
}

const DEFAULT: PressContent = {
    eyebrow: 'As seen in',
    heading: '',
    items: [],
}

// ─── Shared pieces ───────────────────────────────────────────────────────────

const itemsOf = (c: PressContent) => (c.items ?? []).filter(i => i.name || i.logo)
const safeHref = (h: string) => (/^https?:\/\//i.test(h ?? '') ? h : '')

/** The logo, or the name in the heading font. Links out when there's a link. */
function Mark({ item, size = 24, logoHeight = 30, className }: { item: PressItem; size?: number; logoHeight?: number; className?: string }) {
    const { editing } = useBuilder()
    const { palette } = useSection()
    // Logos in one color, like a magazine's credits: white on dark sections, black on light ones.
    const body = item.logo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={item.logo.url} alt={item.name || 'Press logo'} className="w-auto max-w-[160px] object-contain"
            style={{ height: logoHeight, filter: palette.dark ? 'brightness(0) invert(1)' : 'brightness(0)' }} />
        : <Txt role="name" as="span" enter={false} defaults={{ font: 'heading', size, weight: 400 }} className="whitespace-nowrap">{item.name}</Txt>
    const href = safeHref(item.href)
    if (!href || editing) return <span className={cx('inline-flex items-center', className)}>{body}</span>
    return <a href={href} target="_blank" rel="noopener noreferrer" className={cx('inline-flex items-center transition-opacity hover:opacity-70', className)}>{body}</a>
}

function Label({ c, className }: { c: PressContent; className?: string }) {
    return (
        <>
            {c.eyebrow && <Txt role="eyebrow" defaults={{ size: 12, weight: 600, case: 'upper', tracking: 0.28 }} className={cx('!text-[color:var(--s-muted)]', className)}>{c.eyebrow}</Txt>}
            {c.heading && <Txt role="heading" as="h2" defaults={{ font: 'heading', size: 40, weight: 400, leading: 1.1 }} className={className}>{c.heading}</Txt>}
        </>
    )
}

const Quote = ({ item, size = 26 }: { item: PressItem; size?: number }) =>
    item.quote ? <Txt role="quote" as="p" defaults={{ font: 'heading', size, weight: 400, leading: 1.3 }}>“{item.quote}”</Txt> : null

function Empty() {
    return <EditorNote>Add the publications, brands or partners that have featured you.</EditorNote>
}

// ─── Layouts ─────────────────────────────────────────────────────────────────

const LogoRow = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    return (
        <div className="flex flex-col items-center gap-8 text-center">
            <Label c={c} />
            {items.length ? (
                <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6 opacity-80">
                    {items.map((it, i) => <Item key={i}><Mark item={it} /></Item>)}
                </div>
            ) : <Empty />}
        </div>
    )
}

const DottedNames = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    return (
        <div className="flex flex-col items-center gap-6 text-center">
            <Label c={c} />
            {items.length ? (
                <p className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                    {items.map((it, i) => (
                        <span key={i} className="inline-flex items-center gap-5">
                            <Mark item={it} size={30} />
                            {i < items.length - 1 && <span aria-hidden className="h-1 w-1 rounded-full" style={{ background: 'var(--s-accent)' }} />}
                        </span>
                    ))}
                </p>
            ) : <Empty />}
        </div>
    )
}

const MarqueeRow = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    const row = (dup?: boolean) => (
        <span aria-hidden={dup || undefined} className={cx('flex items-center gap-16 pr-16', dup && 'aa-marquee-dup')}>
            {items.map((it, i) => <Mark key={i} item={it} size={28} />)}
        </span>
    )
    return (
        <div className="flex flex-col gap-8 py-14 @3xl:py-20">
            <div className="flex flex-col items-center gap-3 px-5 text-center"><Label c={c} /></div>
            {items.length ? (
                <div className="overflow-hidden py-2"><div className="aa-marquee items-center" style={{ ['--aa-marquee-duration' as string]: '36s' }}>{row()}{row(true)}</div></div>
            ) : <div className="px-5"><Empty /></div>}
        </div>
    )
}

/** Desktop columns that fill whole rows when they can; otherwise the last cell widens to the edge. */
const CELL_COLS = { 3: '@3xl:grid-cols-3', 4: '@3xl:grid-cols-4', 5: '@3xl:grid-cols-5' } as const
const CELL_SPAN = ['', '@3xl:col-span-1', '@3xl:col-span-2', '@3xl:col-span-3', '@3xl:col-span-4']

const Cells = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    const cols = ([5, 4, 3] as const).find(k => items.length % k === 0) ?? 4
    const lastSpan = cols - ((items.length - 1) % cols)
    return (
        <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-3"><Label c={c} /></div>
            {items.length ? (
                <div className={cx('grid grid-cols-2', CELL_COLS[cols])} style={{ borderTop: '1px solid var(--s-border)', borderLeft: '1px solid var(--s-border)' }}>
                    {items.map((it, i) => (
                        <Item key={i} className={cx('flex min-h-28 items-center justify-center p-6',
                            i === items.length - 1 && items.length % 2 === 1 && 'col-span-2', i === items.length - 1 && CELL_SPAN[lastSpan])} style={{ borderRight: '1px solid var(--s-border)', borderBottom: '1px solid var(--s-border)' }}>
                            <Mark item={it} />
                        </Item>
                    ))}
                </div>
            ) : <Empty />}
        </div>
    )
}

const LabelLeft = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    return (
        <div className="grid items-center gap-6 @3xl:grid-cols-[200px_1fr] @3xl:gap-12">
            <div className="flex flex-col gap-2"><Label c={c} /></div>
            {items.length ? (
                <div className="flex flex-wrap items-center gap-x-10 gap-y-5 @3xl:justify-between">
                    {items.map((it, i) => <Item key={i}><Mark item={it} /></Item>)}
                </div>
            ) : <Empty />}
        </div>
    )
}

const FeaturedQuote = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    const featured = items.find(i => i.quote) ?? items[0]
    const others = items.filter(i => i !== featured)
    return (
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
            <Label c={c} />
            {featured ? <>
                <Quote item={featured} size={40} />
                <Mark item={featured} size={22} />
                {others.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 pt-6 opacity-70" style={{ borderTop: '1px solid var(--s-border)' }}>
                        {others.map((it, i) => <Item key={i}><Mark item={it} size={20} logoHeight={24} /></Item>)}
                    </div>
                )}
            </> : <Empty />}
        </div>
    )
}

const BigList = ({ content: c }: LayoutProps<PressContent>) => {
    const items = itemsOf(c)
    return (
        <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-3"><Label c={c} /></div>
            {items.length ? (
                <ul className="flex flex-col">
                    {items.map((it, i) => (
                        <Item as="li" key={i} className="grid items-center gap-3 border-t py-6 last:border-b @3xl:grid-cols-[1fr_1.2fr] @3xl:gap-10" style={{ borderColor: 'var(--s-border)' }}>
                            <Mark item={it} size={44} logoHeight={40} />
                            {it.quote && <Txt role="quote" defaults={{ size: 16, leading: 1.6 }} className="!text-[color:var(--s-muted)]">“{it.quote}”</Txt>}
                        </Item>
                    ))}
                </ul>
            ) : <Empty />}
        </div>
    )
}

const QuoteCards = ({ content: c }: LayoutProps<PressContent>) => {
    // Cards are for quotes; without any, every feature gets a card.
    const all = itemsOf(c)
    const items = all.some(i => i.quote) ? all.filter(i => i.quote) : all
    return (
        <div className="flex flex-col gap-10">
            <div className="flex flex-col items-center gap-3 text-center"><Label c={c} /></div>
            {items.length ? (
                <div className="grid gap-5 @3xl:grid-cols-3">
                    {items.map((it, i) => (
                        <Item key={i} card className="flex flex-col justify-between gap-8 p-7">
                            <Quote item={it} size={22} />
                            <Mark item={it} size={20} logoHeight={26} />
                        </Item>
                    ))}
                </div>
            ) : <Empty />}
        </div>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<PressContent>>[] = [
    LogoRow,
    DottedNames,
    MarqueeRow,
    Cells,
    LabelLeft,
    FeaturedQuote,
    BigList,
    QuoteCards,
]

export const PressSection: SectionDefinition<PressContent> = {
    type: 'Press',
    label: 'Press',
    description: '“As seen in”: publications, brands and partners that featured you.',
    icon: Newspaper,
    wireframeId: 'press',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Heading' },
        { id: 'name', label: 'Names (without a logo)' },
        { id: 'quote', label: 'Quotes' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', placeholder: 'As seen in', max: 40 },
        { kind: 'text', key: 'heading', label: 'Heading (optional)', max: 80 },
        { kind: 'list', key: 'items', label: 'Features', itemLabel: 'Feature', max: 10, empty: { name: '', logo: null, quote: '', href: '' },
            fields: [
                { kind: 'text', key: 'name', label: 'Name', placeholder: 'e.g. Essence', max: 40 },
                { kind: 'media', key: 'logo', label: 'Logo (optional)', accept: 'image', help: 'Shown in one color to match the page. A logo with a see-through background works best.' },
                { kind: 'textarea', key: 'quote', label: 'What they said (quote layouts)', rows: 2, max: 200 },
                { kind: 'text', key: 'href', label: 'Link to the feature (optional)', placeholder: 'https://', max: 300 },
            ] },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
    fullBleed: l => l === 3,
    hideWhen: c => itemsOf(c).length === 0,
    defaultStyle: { spacing: { top: 'l', bottom: 'l', width: 'normal', shadow: false, border: false, dividerTop: 'none', dividerBottom: 'none' } },
}
