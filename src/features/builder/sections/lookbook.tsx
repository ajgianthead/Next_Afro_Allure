'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { BookImage } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { Lightbox } from '@/features/siteBuilder/templates/parts'
import { useBuilder } from '../render/context'
import { resolveHref } from '../render/links'
import { Btn, cx, Item, Media, Txt } from '../render/primitives'
import type { LayoutProps, LinkValue, SectionDefinition } from './types'

export interface LookbookItem {
    media: SiteMedia | null
    title: string
    caption: string
}

export interface LookbookContent {
    eyebrow: string
    heading: string
    intro: string
    items: LookbookItem[]
    button: LinkValue
}

const DEFAULT: LookbookContent = {
    eyebrow: 'Lookbook',
    heading: 'The *collection*',
    intro: '',
    items: [],
    button: { label: '', href: 'book' },
}

const PAD = 'px-5 @3xl:px-12 @5xl:px-20'
const EMPTY: LookbookItem = { media: null, title: '', caption: '' }

// ─── Shared pieces ───────────────────────────────────────────────────────────

/** The looks, padded with empty slots in the editor so the layout shows its shape. */
function useItems(c: LookbookContent, min: number): LookbookItem[] {
    const { editing } = useBuilder()
    const items = (c.items ?? []).filter(i => i.media || i.title)
    return editing && items.length < min ? [...items, ...Array<LookbookItem>(min - items.length).fill(EMPTY)] : items
}

const OpenContext = createContext<(i: number) => void>(() => {})

/** A look's photo; opens the full-screen viewer on the live site. */
function Photo({ item, i, className, rounded = true, style, kenburns }: { item: LookbookItem; i: number; className?: string; rounded?: boolean; style?: React.CSSProperties; kenburns?: boolean }) {
    const open = useContext(OpenContext)
    const { editing } = useBuilder()
    const inner = <Media media={item.media} label="a look" className={cx('h-full w-full', className)} rounded={rounded} style={style} kenburns={kenburns} />
    if (!item.media || editing) return inner
    return <button type="button" onClick={() => open(i)} className="block h-full w-full cursor-zoom-in text-left" aria-label={`Open ${item.title || `look ${i + 1}`}`}>{inner}</button>
}

const Title = ({ item, size = 22, className }: { item: LookbookItem; size?: number; className?: string }) =>
    <Txt role="title" as="h3" defaults={{ font: 'heading', size, weight: 400, leading: 1.15 }} className={className}>{item.title}</Txt>
const Caption = ({ item, className }: { item: LookbookItem; className?: string }) =>
    item.caption ? <Txt role="caption" defaults={{ size: 14, leading: 1.55 }} className={cx('!text-[color:var(--s-muted)]', className)}>{item.caption}</Txt> : null
const Num = ({ i, className }: { i: number; className?: string }) =>
    <Txt role="number" enter={false} defaults={{ size: 12, weight: 500, tracking: 0.2 }} className={cx('!text-[color:var(--s-accent-text)] tabular-nums', className)}>{String(i + 1).padStart(2, '0')}</Txt>

function Header({ c, center, className }: { c: LookbookContent; center?: boolean; className?: string }) {
    if (!c.eyebrow && !c.heading && !c.intro) return null
    return (
        <div className={cx('flex flex-col gap-3', center && 'items-center text-center', className)}>
            {c.eyebrow && <Txt role="eyebrow" defaults={{ size: 12, weight: 600, case: 'upper', tracking: 0.28 }} className="!text-[color:var(--s-accent-text)]">{c.eyebrow}</Txt>}
            {c.heading && <Txt role="heading" as="h2" defaults={{ font: 'heading', size: 52, weight: 400, leading: 1.05 }}>{c.heading}</Txt>}
            {c.intro && <Txt role="intro" defaults={{ size: 17, leading: 1.6 }} className={cx('max-w-xl !text-[color:var(--s-muted)]', center && 'mx-auto')}>{c.intro}</Txt>}
        </div>
    )
}

function Action({ c, center, className }: { c: LookbookContent; center?: boolean; className?: string }) {
    const { bookHref } = useBuilder()
    if (!c.button?.label) return null
    return <div className={cx('flex', center && 'justify-center', className)}><Btn href={resolveHref(c.button.href, bookHref)} variant="secondary">{c.button.label}</Btn></div>
}

/** The full-screen viewer for the section's photos. */
function Viewer({ c, children }: { c: LookbookContent; children: React.ReactNode }) {
    const [open, setOpen] = useState<number | null>(null)
    const photos = (c.items ?? []).filter(i => i.media || i.title).map(i => i.media).filter((m): m is SiteMedia => !!m)
    // Indexes in the layouts count every look; the viewer only has the ones with photos.
    const looks = (c.items ?? []).filter(i => i.media || i.title)
    const openAt = (i: number) => {
        const m = looks[i]?.media
        const at = m ? photos.indexOf(m) : -1
        if (at >= 0) setOpen(at)
    }
    return (
        <OpenContext.Provider value={openAt}>
            {children}
            {open !== null && photos[open] && <Lightbox items={photos} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
        </OpenContext.Provider>
    )
}

/** True when the page should keep still (thumbnails, or reduce motion on the live site). */
function useStill(): boolean {
    const { still, editing } = useBuilder()
    const [reduced, setReduced] = useState(false)
    useEffect(() => { setReduced(!editing && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) }, [editing])
    return !!still || reduced
}

// ─── Layouts ─────────────────────────────────────────────────────────────────

/** The section pins while the looks slide sideways as you scroll down. */
const Horizontal = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 5)
    const still = useStill()
    const outer = useRef<HTMLDivElement>(null)
    const track = useRef<HTMLDivElement>(null)
    const [dist, setDist] = useState(0)

    useEffect(() => {
        const o = outer.current, t = track.current
        const win = o?.ownerDocument.defaultView
        if (!o || !t || !win || still) { setDist(0); return }
        let frame = 0
        const update = () => {
            frame = 0
            const d = Math.max(0, t.scrollWidth - o.clientWidth)
            const total = o.offsetHeight - win.innerHeight
            const p = total > 0 ? Math.min(1, Math.max(0, -o.getBoundingClientRect().top / total)) : 0
            t.style.transform = `translate3d(${-p * d}px, 0, 0)`
        }
        const measure = () => { setDist(Math.max(0, t.scrollWidth - o.clientWidth)); update() }
        const onScroll = () => { if (!frame) frame = win.requestAnimationFrame(update) }
        const ro = new win.ResizeObserver(measure)
        ro.observe(t)
        ro.observe(o)
        measure()
        win.addEventListener('scroll', onScroll, { passive: true })
        return () => {
            ro.disconnect()
            win.removeEventListener('scroll', onScroll)
            if (frame) win.cancelAnimationFrame(frame)
            t.style.transform = ''
        }
    }, [still, items.length])

    const pinned = dist > 0
    return (
        <Viewer c={c}>
            <div ref={outer} style={{ height: pinned ? `calc(100svh + ${dist}px)` : undefined }}>
                <div className={cx('flex flex-col justify-center gap-10 py-16', pinned ? 'sticky top-0 h-svh overflow-hidden' : 'overflow-x-auto')}>
                    <div className={cx(PAD, 'flex flex-wrap items-end justify-between gap-6')}>
                        <Header c={c} />
                        <Action c={c} />
                    </div>
                    <div ref={track} className={cx(PAD, 'flex w-max gap-5 will-change-transform @3xl:gap-8')}>
                        {items.map((it, i) => (
                            <Item key={i} className="flex w-[72cqi] flex-col gap-3 @3xl:w-[30cqi]">
                                <div className="aspect-[3/4] w-full [max-height:58svh]"><Photo item={it} i={i} /></div>
                                <div className="flex items-baseline gap-3"><Num i={i} /><Title item={it} size={20} /></div>
                                <Caption item={it} />
                            </Item>
                        ))}
                    </div>
                </div>
            </div>
        </Viewer>
    )
}

const SwipeStrip = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 4)
    return (
        <Viewer c={c}>
            <div className="flex flex-col gap-10">
                <div className="flex flex-wrap items-end justify-between gap-6"><Header c={c} /><Action c={c} /></div>
                <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 [scrollbar-width:thin] @3xl:-mx-12 @3xl:px-12" tabIndex={0} aria-label="Looks">
                    {items.map((it, i) => (
                        <Item key={i} className="flex w-[70cqi] shrink-0 snap-start flex-col gap-3 @3xl:w-[28cqi]">
                            <div className="aspect-[3/4]"><Photo item={it} i={i} /></div>
                            <Title item={it} size={20} />
                            <Caption item={it} />
                        </Item>
                    ))}
                </div>
            </div>
        </Viewer>
    )
}

const Spread = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 3)
    const [first, ...rest] = items
    return (
        <Viewer c={c}>
            <div className="flex flex-col gap-12">
                <Header c={c} />
                {first && (
                    <div className="grid gap-6 @3xl:grid-cols-[1.35fr_1fr] @3xl:gap-10">
                        <Item className="flex flex-col gap-3">
                            <div className="aspect-[4/5]"><Photo item={first} i={0} kenburns /></div>
                            <div className="flex items-baseline gap-3"><Num i={0} /><Title item={first} /></div>
                            <Caption item={first} />
                        </Item>
                        <div className="grid content-start gap-6 @3xl:pt-24">
                            {rest.slice(0, 2).map((it, k) => (
                                <Item key={k} className="flex flex-col gap-3">
                                    <div className="aspect-[4/3]"><Photo item={it} i={k + 1} /></div>
                                    <div className="flex items-baseline gap-3"><Num i={k + 1} /><Title item={it} size={20} /></div>
                                    <Caption item={it} />
                                </Item>
                            ))}
                        </div>
                    </div>
                )}
                {rest.length >= 5 && (
                    <div className="grid grid-cols-3 gap-3 @3xl:gap-6">
                        {/* Whole rows only: a lone photo at the end looks unfinished. */}
                        {rest.slice(2, 2 + Math.floor((rest.length - 2) / 3) * 3).map((it, k) => (
                            <Item key={k} className="flex flex-col gap-3">
                                <div className="aspect-[3/4]"><Photo item={it} i={k + 3} /></div>
                                <Title item={it} size={18} />
                            </Item>
                        ))}
                    </div>
                )}
                <Action c={c} />
            </div>
        </Viewer>
    )
}

/** Cards that stick near the top and stack over each other as you scroll. */
const StickyStack = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 3)
    return (
        <Viewer c={c}>
            <div className="flex flex-col gap-10">
                <Header c={c} center />
                <div className="flex flex-col gap-8">
                    {items.map((it, i) => (
                        <Item key={i} className="sticky overflow-hidden" style={{ top: `${72 + i * 14}px`, borderRadius: 'var(--s-radius)', background: 'var(--s-bg)', boxShadow: '0 -18px 40px -24px rgba(0,0,0,.45)' }}>
                            <div className="relative aspect-[4/5] @3xl:aspect-[16/8]">
                                <Photo item={it} i={i} rounded={false} />
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black/60 to-transparent p-5 @3xl:p-8"
                                    style={{ color: '#fff', ['--s-fg' as string]: '#fff', ['--s-muted' as string]: 'rgba(255,255,255,.82)', ['--s-accent-text' as string]: '#fff' }}>
                                    <div className="flex flex-col gap-1"><Num i={i} /><Title item={it} size={32} /></div>
                                    <Caption item={it} className="hidden max-w-sm text-right @3xl:block" />
                                </div>
                            </div>
                        </Item>
                    ))}
                </div>
                <Action c={c} center />
            </div>
        </Viewer>
    )
}

const Zigzag = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 3)
    return (
        <Viewer c={c}>
            <div className="flex flex-col gap-14 @3xl:gap-24">
                <Header c={c} />
                {items.map((it, i) => (
                    <Item key={i} className={cx('grid items-center gap-6 @3xl:grid-cols-[1.3fr_1fr] @3xl:gap-16', i % 2 === 1 && '@3xl:grid-cols-[1fr_1.3fr]')}>
                        <div className={cx('aspect-[4/5]', i % 2 === 1 && '@3xl:order-2')}><Photo item={it} i={i} kenburns /></div>
                        <div className="flex flex-col gap-4">
                            <Num i={i} />
                            <Title item={it} size={40} />
                            <Caption item={it} className="max-w-sm" />
                        </div>
                    </Item>
                ))}
                <Action c={c} />
            </div>
        </Viewer>
    )
}

const Triptych = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 3)
    return (
        <Viewer c={c}>
            <div className="flex flex-col gap-10">
                <Header c={c} center />
                <div className="grid grid-cols-1 gap-x-5 gap-y-10 @xl:grid-cols-3">
                    {items.map((it, i) => (
                        <Item key={i} className={cx('flex flex-col gap-3', i % 3 === 1 && '@xl:mt-16')}>
                            <div className="aspect-[2/3]"><Photo item={it} i={i} /></div>
                            <div className="flex items-baseline justify-between gap-3"><Title item={it} size={20} /><Num i={i} /></div>
                            <Caption item={it} />
                        </Item>
                    ))}
                </div>
                <Action c={c} center />
            </div>
        </Viewer>
    )
}

/** A list of names; the one under the pointer shows its photo beside the list (phones: a photo per row). */
const IndexList = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 4)
    const [active, setActive] = useState(0)
    const current = items[Math.min(active, items.length - 1)]
    return (
        <Viewer c={c}>
            <div className="flex flex-col gap-10">
                <Header c={c} />
                <div className="grid gap-10 @3xl:grid-cols-[1.3fr_1fr] @3xl:gap-16">
                    <ol className="flex flex-col">
                        {items.map((it, i) => (
                            <Item as="li" key={i} className="border-t py-5 last:border-b" style={{ borderColor: 'var(--s-border)' }}>
                                <div className="flex items-center gap-4" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>
                                    <div className="h-16 w-12 shrink-0 @3xl:hidden"><Photo item={it} i={i} /></div>
                                    <Num i={i} />
                                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                                        <Title item={it} size={36} className="transition-opacity" />
                                        <Caption item={it} />
                                    </div>
                                </div>
                            </Item>
                        ))}
                    </ol>
                    <div className="hidden @3xl:block">
                        <div className="sticky top-24 aspect-[3/4] w-full">
                            {current && <Photo key={active} item={current} i={Math.min(active, items.length - 1)} />}
                        </div>
                    </div>
                </div>
                <Action c={c} />
            </div>
        </Viewer>
    )
}

/** Each look fills the screen and the next slides over it. */
const FullScreen = ({ content: c }: LayoutProps<LookbookContent>) => {
    const items = useItems(c, 3)
    return (
        <Viewer c={c}>
            {(c.eyebrow || c.heading || c.intro) && <div className={cx(PAD, 'py-16 @3xl:py-24')}><Header c={c} center /></div>}
            {items.map((it, i) => (
                <div key={i} className="sticky top-0 h-svh overflow-hidden" style={{ background: 'var(--s-bg)' }}>
                    <Photo item={it} i={i} rounded={false} kenburns />
                    <div className={cx(PAD, 'pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 bg-gradient-to-t from-black/60 to-transparent pb-10 pt-32 @3xl:pb-14')}
                        style={{ color: '#fff', ['--s-fg' as string]: '#fff', ['--s-muted' as string]: 'rgba(255,255,255,.82)', ['--s-accent-text' as string]: '#fff' }}>
                        <div className="flex flex-col gap-2"><Num i={i} /><Title item={it} size={56} /></div>
                        <Caption item={it} className="hidden max-w-xs text-right @3xl:block" />
                    </div>
                </div>
            ))}
            {c.button?.label && <div className={cx(PAD, 'py-12')}><Action c={c} center /></div>}
        </Viewer>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<LookbookContent>>[] = [
    Horizontal,
    SwipeStrip,
    Spread,
    StickyStack,
    Zigzag,
    Triptych,
    IndexList,
    FullScreen,
]

export const LookbookSection: SectionDefinition<LookbookContent> = {
    type: 'Lookbook',
    label: 'Lookbook',
    description: 'Your best looks, big, with a name and a line about each.',
    icon: BookImage,
    wireframeId: 'lookbook',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Heading' },
        { id: 'intro', label: 'Intro text' },
        { id: 'title', label: 'Look names' },
        { id: 'caption', label: 'Look captions' },
        { id: 'number', label: 'Numbers' },
        { id: 'button', label: 'Button' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', placeholder: 'Lookbook', max: 60 },
        { kind: 'text', key: 'heading', label: 'Heading', placeholder: 'The collection', max: 100 },
        { kind: 'textarea', key: 'intro', label: 'Intro (optional)', rows: 2, max: 240 },
        { kind: 'list', key: 'items', label: 'Looks', itemLabel: 'Look', max: 12, empty: { media: null, title: '', caption: '' },
            fields: [
                { kind: 'media', key: 'media', label: 'Photo or video', accept: 'media' },
                { kind: 'text', key: 'title', label: 'Name', placeholder: 'e.g. Boho knotless', max: 60 },
                { kind: 'text', key: 'caption', label: 'Caption', placeholder: 'e.g. Waist length · 6 hours', max: 120 },
            ] },
        { kind: 'link', key: 'button', label: 'Button (optional)' },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
    fullBleed: l => l === 1 || l === 8,
    hideWhen: c => !(c.items ?? []).some(i => i.media || i.title),
    defaultStyle: { spacing: { top: 'xl', bottom: 'xl', width: 'wide', shadow: false, border: false, dividerTop: 'none', dividerBottom: 'none' } },
    defaultAnimation: { entrance: 'fade-up', target: 'text-then-items', duration: 900, stagger: 120 },
}
