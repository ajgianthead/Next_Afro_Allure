'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight, SplitSquareHorizontal } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder } from '../render/context'
import { cx, Item, Media, Txt } from '../render/primitives'
import { EditorNote, Header } from './shared'
import type { LayoutProps, SectionDefinition } from './types'

export interface TransformationsContent {
    eyebrow: string
    heading: string
    intro: string
    pairs: { before: SiteMedia | null; after: SiteMedia | null; caption: string }[]
}

const DEFAULT: TransformationsContent = {
    eyebrow: 'Transformations',
    heading: 'Before & *after*',
    intro: '',
    pairs: [],
}

type Pair = TransformationsContent['pairs'][number]

// ─── Shared pieces ───────────────────────────────────────────────────────────

/** The pairs, with empty ones in the editor so the layout shows. */
function usePairs(c: TransformationsContent, min = 1): Pair[] {
    const { editing } = useBuilder()
    const pairs = (c.pairs ?? []).filter(p => p.before || p.after)
    if (!editing || pairs.length >= min) return pairs
    return [...pairs, ...Array.from({ length: min - pairs.length }, () => ({ before: null, after: null, caption: '' }))]
}

const Tag = ({ children, side }: { children: string; side: 'left' | 'right' }) => (
    <span className={cx('pointer-events-none absolute top-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm', side === 'left' ? 'left-3' : 'right-3')}>{children}</span>
)

/** Drag (or use the arrow keys) to wipe between before and after. */
export function Compare({ pair, className, start = 50 }: { pair: Pair; className?: string; start?: number }) {
    const [pos, setPos] = useState(start)
    return (
        <div className={cx('relative w-full select-none overflow-hidden', className)} style={{ borderRadius: 'var(--s-radius)' }} data-enter="media">
            <Media media={pair.after} label="the after photo" className="absolute inset-0 h-full w-full" rounded={false} />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
                <Media media={pair.before} label="the before photo" className="h-full w-full" rounded={false} />
            </div>
            <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,.4)]" style={{ left: `${pos}%` }}>
                <span className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg">
                    <ChevronLeft size={14} /><ChevronRight size={14} />
                </span>
            </div>
            <Tag side="left">Before</Tag>
            <Tag side="right">After</Tag>
            <input type="range" min={0} max={100} value={pos} onChange={e => setPos(Number(e.target.value))}
                aria-label="Compare before and after" className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
        </div>
    )
}

const Caption = ({ p, center }: { p: Pair; center?: boolean }) =>
    p.caption ? <Txt role="caption" as="span" defaults={{ size: 15 }} className={cx('!text-[color:var(--s-muted)]', center && 'text-center')}>{p.caption}</Txt> : null

function Frame({ c, center = true, children, pairs }: { c: TransformationsContent; center?: boolean; children: React.ReactNode; pairs: Pair[] }) {
    return (
        <div className="flex flex-col gap-10">
            <Header eyebrow={c.eyebrow} heading={c.heading} intro={c.intro} center={center} />
            {pairs.length ? children : <EditorNote>Add before and after photos in Properties.</EditorNote>}
        </div>
    )
}

// ─── Layouts ─────────────────────────────────────────────────────────────────

const Single = ({ content: c }: LayoutProps<TransformationsContent>) => {
    const pairs = usePairs(c)
    const p = pairs[0]
    return (
        <Frame c={c} pairs={pairs}>
            {p && <div className="mx-auto flex w-full max-w-3xl flex-col gap-3"><Compare pair={p} className="aspect-[4/5] @3xl:aspect-[16/10]" /><Caption p={p} center /></div>}
        </Frame>
    )
}

const GridSliders = ({ content: c }: LayoutProps<TransformationsContent>) => {
    const pairs = usePairs(c, 2)
    return (
        <Frame c={c} pairs={pairs}>
            <div className="grid gap-6 @3xl:grid-cols-2">
                {pairs.map((p, i) => <Item key={i} className="flex flex-col gap-3"><Compare pair={p} className="aspect-[4/5]" /><Caption p={p} /></Item>)}
            </div>
        </Frame>
    )
}

/** Before and after side by side, labeled, for each pair. Growth from here on. */
const SideBySide = ({ content: c }: LayoutProps<TransformationsContent>) => {
    const pairs = usePairs(c, 2)
    return (
        <Frame c={c} pairs={pairs}>
            <div className="flex flex-col gap-12">
                {pairs.map((p, i) => (
                    <Item key={i} className="flex flex-col gap-4">
                        <div className="grid grid-cols-2 gap-2 @3xl:gap-4">
                            {(['before', 'after'] as const).map(k => (
                                <div key={k} className="relative aspect-[4/5]">
                                    <Media media={p[k]} label={`the ${k} photo`} className="h-full w-full" />
                                    <Tag side="left">{k === 'before' ? 'Before' : 'After'}</Tag>
                                </div>
                            ))}
                        </div>
                        <Caption p={p} center />
                    </Item>
                ))}
            </div>
        </Frame>
    )
}

/** One slider at a time with arrows and thumbnails. */
const Carousel = ({ content: c }: LayoutProps<TransformationsContent>) => {
    const pairs = usePairs(c, 3)
    const [i, setI] = useState(0)
    const n = pairs.length
    const p = pairs[Math.min(i, n - 1)]
    return (
        <Frame c={c} pairs={pairs}>
            {p && (
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
                    <Compare key={i} pair={p} className="aspect-[4/5] @3xl:aspect-[16/10]" />
                    <div className="flex items-center justify-between gap-4">
                        <Caption p={p} />
                        <div className="ml-auto flex items-center gap-3">
                            <button type="button" aria-label="Previous" onClick={() => setI((i - 1 + n) % n)} className="flex h-10 w-10 items-center justify-center rounded-full" style={{ border: '1px solid var(--s-border)' }}><ChevronLeft size={16} /></button>
                            <span className="text-sm tabular-nums" style={{ color: 'var(--s-muted)' }} aria-live="polite">{i + 1} / {n}</span>
                            <button type="button" aria-label="Next" onClick={() => setI((i + 1) % n)} className="flex h-10 w-10 items-center justify-center rounded-full" style={{ border: '1px solid var(--s-border)' }}><ChevronRight size={16} /></button>
                        </div>
                    </div>
                </div>
            )}
        </Frame>
    )
}

/** Shows the before; the after fades in on hover (and on tap). */
const HoverReveal = ({ content: c }: LayoutProps<TransformationsContent>) => {
    const pairs = usePairs(c, 3)
    const [shown, setShown] = useState<number | null>(null)
    return (
        <Frame c={c} pairs={pairs}>
            <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                {pairs.map((p, i) => (
                    <Item key={i} className="flex flex-col gap-3">
                        <button type="button" className="group relative block aspect-[4/5] w-full overflow-hidden text-left" style={{ borderRadius: 'var(--s-radius)' }}
                            onClick={() => setShown(shown === i ? null : i)} aria-pressed={shown === i} aria-label={shown === i ? 'Show the before photo' : 'Show the after photo'}>
                            <Media media={p.before} label="the before photo" className="absolute inset-0 h-full w-full" rounded={false} />
                            <div className={cx('absolute inset-0 transition-opacity duration-700 group-hover:opacity-100', shown === i ? 'opacity-100' : 'opacity-0')}>
                                <Media media={p.after} label="the after photo" className="h-full w-full" rounded={false} />
                            </div>
                            <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">Hover for after</span>
                        </button>
                        <Caption p={p} />
                    </Item>
                ))}
            </div>
        </Frame>
    )
}

/** One big slider with the text beside it, and the other pairs as a strip below. */
const Stage = ({ content: c }: LayoutProps<TransformationsContent>) => {
    const pairs = usePairs(c, 3)
    const [i, setI] = useState(0)
    const p = pairs[Math.min(i, pairs.length - 1)]
    return (
        <div className="grid items-start gap-10 @4xl:grid-cols-[1fr_1.3fr] @4xl:gap-16">
            <div className="flex flex-col gap-6 @4xl:sticky @4xl:top-24">
                <Header eyebrow={c.eyebrow} heading={c.heading} intro={c.intro} size={48} />
                {p && <Caption p={p} />}
                {pairs.length > 1 && (
                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose a transformation">
                        {pairs.map((q, k) => (
                            <button key={k} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)} aria-label={`Transformation ${k + 1}`}
                                className="h-16 w-16 overflow-hidden transition-opacity" style={{ borderRadius: 'var(--s-radius)', opacity: k === i ? 1 : 0.5, outline: k === i ? '2px solid var(--s-accent)' : undefined, outlineOffset: 2 }}>
                                <Media media={q.after ?? q.before} label="a photo" className="h-full w-full" />
                            </button>
                        ))}
                    </div>
                )}
            </div>
            {p ? <Compare key={i} pair={p} className="aspect-[4/5]" /> : <EditorNote>Add before and after photos in Properties.</EditorNote>}
        </div>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<TransformationsContent>>[] = [
    Single, GridSliders, SideBySide, Carousel, HoverReveal, Stage,
]

export const TransformationsSection: SectionDefinition<TransformationsContent> = {
    type: 'Transformations',
    label: 'Before & after',
    description: 'Transformations with a slider that wipes from before to after.',
    icon: SplitSquareHorizontal,
    wireframeId: 'transformations',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Heading' },
        { id: 'intro', label: 'Intro text' },
        { id: 'caption', label: 'Captions' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', placeholder: 'Transformations', max: 40 },
        { kind: 'text', key: 'heading', label: 'Heading', placeholder: 'Before & after', max: 100 },
        { kind: 'textarea', key: 'intro', label: 'Intro (optional)', rows: 2, max: 300 },
        { kind: 'list', key: 'pairs', label: 'Before and after photos', itemLabel: 'Transformation', max: 8, empty: { before: null, after: null, caption: '' },
            fields: [
                { kind: 'media', key: 'before', label: 'Before', accept: 'media' },
                { kind: 'media', key: 'after', label: 'After', accept: 'media' },
                { kind: 'text', key: 'caption', label: 'Caption (optional)', placeholder: 'Knotless braids, 6 hours', max: 80 },
            ] },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
}
