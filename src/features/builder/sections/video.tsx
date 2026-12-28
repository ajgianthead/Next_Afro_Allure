'use client'

import { useEffect, useRef } from 'react'
import { Clapperboard } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder } from '../render/context'
import { Btn, cx, Item, Media } from '../render/primitives'
import { resolveHref } from '../render/links'
import { EditorNote, Header } from './shared'
import type { LayoutProps, LinkValue, SectionDefinition } from './types'

export interface VideoContent {
    eyebrow: string
    heading: string
    text: string
    media: SiteMedia | null
    /** Short vertical videos (Reels, TikToks) for the reels layouts. */
    reels: SiteMedia[]
    button: LinkValue
}

const DEFAULT: VideoContent = {
    eyebrow: '',
    heading: 'Watch the *process*',
    text: '',
    media: null,
    reels: [],
    button: { label: '', href: 'book' },
}

// ─── Shared pieces ───────────────────────────────────────────────────────────

function Copy({ c, center, size = 44, className }: { c: VideoContent; center?: boolean; size?: number; className?: string }) {
    const { bookHref } = useBuilder()
    return (
        <div className={cx('flex flex-col gap-6', center && 'items-center text-center', className)}>
            <Header eyebrow={c.eyebrow} heading={c.heading} intro={c.text} center={center} size={size} />
            {c.button?.label && <div><Btn href={resolveHref(c.button.href, bookHref)}>{c.button.label}</Btn></div>}
        </div>
    )
}

function useReels(c: VideoContent, min: number): (SiteMedia | null)[] {
    const { editing } = useBuilder()
    const reels = c.reels ?? []
    return editing && reels.length < min ? [...reels, ...Array<null>(min - reels.length).fill(null)] : reels
}

/** A phone outline around a vertical video. */
const Phone = ({ media, className }: { media: SiteMedia | null; className?: string }) => (
    <div className={cx('relative rounded-[42px] p-2.5 shadow-2xl', className)} style={{ background: '#0b0b0c' }} data-enter="media">
        <div className="absolute left-1/2 top-4 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-black" aria-hidden />
        <Media media={media} label="a vertical video" className="aspect-[9/19] w-full !rounded-[34px]" rounded={false} />
    </div>
)

// ─── Layouts ─────────────────────────────────────────────────────────────────

const Centered = ({ content: c }: LayoutProps<VideoContent>) => (
    <div className="flex flex-col gap-10">
        <Copy c={c} center />
        <Media media={c.media} label="a video" className="aspect-video w-full" />
    </div>
)

const Split = ({ content: c }: LayoutProps<VideoContent>) => (
    <div className="grid items-center gap-10 @3xl:grid-cols-[1fr_1.3fr] @3xl:gap-16">
        <Copy c={c} />
        <Media media={c.media} label="a video" className="aspect-video w-full" />
    </div>
)

/** A row of vertical reels. Growth from here on. */
const Reels = ({ content: c }: LayoutProps<VideoContent>) => {
    const reels = useReels(c, 3)
    return (
        <div className="flex flex-col gap-10">
            <Copy c={c} center />
            {reels.length ? (
                <div className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none] @4xl:grid @4xl:grid-cols-4 @4xl:overflow-visible">
                    {reels.slice(0, 4).map((m, i) => (
                        <Item key={i} className={cx('w-[62%] flex-none snap-center @4xl:w-auto', i % 2 === 1 && '@4xl:translate-y-8')}>
                            <Media media={m} label="a vertical video" className="aspect-[9/16] w-full" />
                        </Item>
                    ))}
                </div>
            ) : <EditorNote>Add vertical videos in Properties.</EditorNote>}
        </div>
    )
}

/** The video fills the section, with the text over it. */
const Background = ({ content: c }: LayoutProps<VideoContent>) => (
    <div className="relative isolate flex min-h-[80svh] items-center overflow-hidden">
        <div className="absolute inset-0 -z-10" data-parallax="">
            <Media media={c.media} label="a background video" className="h-full w-full" rounded={false} />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(0,0,0,.6), rgba(0,0,0,.15))' }} />
        </div>
        <div className="w-full px-5 py-24 @3xl:px-12 @5xl:px-20" style={{ ['--s-fg' as string]: '#fff', ['--s-muted' as string]: 'rgba(255,255,255,.85)', ['--s-accent-text' as string]: '#fff', color: '#fff' }}>
            <Copy c={c} size={56} className="max-w-xl" />
        </div>
    </div>
)

/** A vertical video in a phone, with the text beside it. */
const PhoneFrame = ({ content: c }: LayoutProps<VideoContent>) => {
    const reels = useReels(c, 1)
    return (
        <div className="grid items-center gap-12 @3xl:grid-cols-[1.2fr_1fr] @3xl:gap-20">
            <Copy c={c} size={48} />
            <Phone media={reels[0] ?? c.media} className="mx-auto w-full max-w-[300px] rotate-[3deg]" />
        </div>
    )
}

/** Starts as a framed video and grows to the full width as it scrolls up the screen. */
const GrowOnScroll = ({ content: c }: LayoutProps<VideoContent>) => {
    const { editing } = useBuilder()
    const wrap = useRef<HTMLDivElement>(null)
    const frame = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const w = wrap.current, f = frame.current
        if (editing || !w || !f) return
        const win = w.ownerDocument.defaultView ?? window
        if (win.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
        let raf = 0
        const update = () => {
            raf = 0
            const r = w.getBoundingClientRect()
            const p = Math.min(1, Math.max(0, (win.innerHeight - r.top) / (win.innerHeight * 0.9)))
            f.style.width = `${68 + p * 32}%`
            f.style.borderRadius = `${(1 - p) * 28}px`
        }
        const onScroll = () => { if (!raf) raf = win.requestAnimationFrame(update) }
        update()
        win.addEventListener('scroll', onScroll, { passive: true })
        win.addEventListener('resize', onScroll)
        return () => { win.removeEventListener('scroll', onScroll); win.removeEventListener('resize', onScroll); if (raf) win.cancelAnimationFrame(raf) }
    }, [editing])
    return (
        <div className="flex flex-col gap-12 py-4">
            <div className="px-5 @3xl:px-12"><Copy c={c} center /></div>
            <div ref={wrap} className="flex justify-center">
                <div ref={frame} className="overflow-hidden" style={{ width: editing ? '100%' : '68%', borderRadius: 28 }}>
                    <Media media={c.media} label="a video" className="aspect-video w-full" rounded={false} />
                </div>
            </div>
        </div>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<VideoContent>>[] = [Centered, Split, Reels, Background, PhoneFrame, GrowOnScroll]

export const VideoSection: SectionDefinition<VideoContent> = {
    type: 'Video',
    label: 'Video',
    description: 'A video of your work or space, or a row of Reels.',
    icon: Clapperboard,
    wireframeId: 'video',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Heading' },
        { id: 'intro', label: 'Text' },
        { id: 'button', label: 'Button' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', max: 40 },
        { kind: 'text', key: 'heading', label: 'Heading', placeholder: 'Watch the process', max: 100 },
        { kind: 'textarea', key: 'text', label: 'Text (optional)', rows: 2, max: 300 },
        { kind: 'media', key: 'media', label: 'Video (or photo)', accept: 'media' },
        { kind: 'mediaList', key: 'reels', label: 'Vertical videos (Reels, Phone)', max: 6 },
        { kind: 'link', key: 'button', label: 'Button (optional)' },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
    fullBleed: l => l === 4 || l === 6,
}
