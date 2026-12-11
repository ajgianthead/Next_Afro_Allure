'use client'

import { useEffect, useRef } from 'react'
import { Quote } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder } from '../render/context'
import { resolveHref } from '../render/links'
import { accentSegments, Btn, cx, Media, Txt } from '../render/primitives'
import type { LayoutProps, LinkValue, SectionDefinition } from './types'

export interface StatementContent {
    eyebrow: string
    /** One or two sentences. *Stars* mark accent words; [photo] marks where the inline photo goes. */
    statement: string
    /** Who said it, or a signature line ("— Kayla, founder"). */
    attribution: string
    media: SiteMedia | null
    media2: SiteMedia | null
    button: LinkValue
}

const DEFAULT: StatementContent = {
    eyebrow: '',
    statement: 'Every appointment is unhurried. Every detail, *considered*.',
    attribution: '',
    media: null,
    media2: null,
    button: { label: '', href: 'book' },
}

const PHOTO_TOKEN = '[photo]'
const PAD = 'px-5 @3xl:px-12 @5xl:px-20'

// ─── Shared pieces ───────────────────────────────────────────────────────────

const Eyebrow = ({ c, className }: { c: StatementContent; className?: string }) =>
    c.eyebrow ? <Txt role="eyebrow" defaults={{ size: 12, weight: 600, case: 'upper', tracking: 0.28 }} className={cx('!text-[color:var(--s-accent-text)]', className)}>{c.eyebrow}</Txt> : null

/** The statement without the [photo] marker (layouts that don't set a photo into the text). */
const textOf = (c: StatementContent) => c.statement.replace(PHOTO_TOKEN, ' ').replace(/\s{2,}/g, ' ').trim()

function Statement({ c, size = 56, className, as = 'h2', children }: { c: StatementContent; size?: number; className?: string; as?: 'h2' | 'p'; children?: React.ReactNode }) {
    return (
        <Txt role="heading" as={as} defaults={{ font: 'heading', size, weight: 400, leading: 1.08, tracking: -0.01 }} className={className}>
            {children ?? textOf(c)}
        </Txt>
    )
}

function Attribution({ c, className, rule = true }: { c: StatementContent; className?: string; rule?: boolean }) {
    if (!c.attribution) return null
    return (
        <div className={cx('flex items-center gap-3', className)}>
            {rule && <span aria-hidden className="h-px w-10" style={{ background: 'var(--s-accent)' }} />}
            <Txt role="attribution" defaults={{ size: 13, weight: 500, case: 'upper', tracking: 0.2 }} className="!text-[color:var(--s-muted)]">{c.attribution}</Txt>
        </div>
    )
}

function Action({ c, className }: { c: StatementContent; className?: string }) {
    const { bookHref } = useBuilder()
    if (!c.button?.label) return null
    return <div className={className}><Btn href={resolveHref(c.button.href, bookHref)} variant="secondary">{c.button.label}</Btn></div>
}

const OnPhoto = { color: '#fff', ['--s-fg' as string]: '#fff', ['--s-muted' as string]: 'rgba(255,255,255,.82)', ['--s-accent-text' as string]: '#fff' } as React.CSSProperties

// ─── Layouts ─────────────────────────────────────────────────────────────────

const Centered = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="mx-auto flex max-w-5xl flex-col items-center gap-7 py-6 text-center @3xl:py-12">
        <Eyebrow c={c} />
        <Statement c={c} size={60} />
        <Attribution c={c} className="justify-center" />
        <Action c={c} />
    </div>
)

const LeftHuge = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="flex flex-col gap-8 py-6 @3xl:py-14">
        <Eyebrow c={c} />
        <Statement c={c} size={84} className="max-w-6xl" />
        <div className="flex flex-wrap items-center justify-between gap-6 pt-2">
            <Attribution c={c} />
            <Action c={c} />
        </div>
    </div>
)

/** A small photo set into the sentence, where [photo] is (or after the third word). */
const InlinePhoto = ({ content: c }: LayoutProps<StatementContent>) => {
    let [before, after] = c.statement.includes(PHOTO_TOKEN) ? c.statement.split(PHOTO_TOKEN) : [null, null]
    if (before === null) {
        const words = c.statement.split(' ')
        before = words.slice(0, 3).join(' ') + ' '
        after = ' ' + words.slice(3).join(' ')
    }
    // An accent word can't span the photo; close and reopen its stars around it.
    const open = (before.match(/\*/g)?.length ?? 0) % 2 === 1
    if (open) { before += '*'; after = '*' + after }
    return (
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 py-6 text-center @3xl:py-12">
            <Eyebrow c={c} />
            <Statement c={c} size={72}>
                {[
                    before,
                    <span key="photo" className="relative mx-[0.12em] inline-block h-[0.82em] w-[1.9em] overflow-hidden align-[-0.08em]" style={{ borderRadius: '999px' }}>
                        <Media media={c.media} label="a small photo" className="absolute inset-0 h-full w-full" rounded={false} />
                    </span>,
                    after ?? '',
                ]}
            </Statement>
            <Attribution c={c} className="justify-center" />
            <Action c={c} />
        </div>
    )
}

const SplitPhoto = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="grid items-end gap-10 @3xl:grid-cols-[1.6fr_1fr] @3xl:gap-16">
        <div className="flex flex-col gap-7">
            <Eyebrow c={c} />
            <Statement c={c} size={64} />
            <Attribution c={c} />
            <Action c={c} />
        </div>
        <Media media={c.media} label="a portrait photo" className="aspect-[3/4] w-full" kenburns />
    </div>
)

const OverPhoto = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="relative isolate flex min-h-[80svh] items-center overflow-hidden">
        <div className="absolute inset-0 -z-10" data-kenburns="">
            <Media media={c.media} label="a background photo" className="h-full w-full" rounded={false} />
            <div className="absolute inset-0 bg-black/50" />
        </div>
        <div className={cx(PAD, 'mx-auto flex w-full max-w-5xl flex-col items-center gap-7 py-24 text-center')} style={OnPhoto}>
            <Eyebrow c={c} />
            <Statement c={c} size={64} />
            <Attribution c={c} className="justify-center" />
            <Action c={c} />
        </div>
    </div>
)

const Marquee = ({ content: c }: LayoutProps<StatementContent>) => {
    const line = textOf(c)
    return (
        <div className="flex flex-col gap-8 overflow-hidden py-14 @3xl:py-20">
            <div className="aa-marquee" style={{ ['--aa-marquee-duration' as string]: '48s' }}>
                <Statement c={c} size={96} className="whitespace-nowrap pr-[0.6em]">{line}</Statement>
                <span aria-hidden className="aa-marquee-dup"><Statement c={c} size={96} as="p" className="whitespace-nowrap pr-[0.6em]">{line}</Statement></span>
            </div>
            {(c.attribution || c.button?.label) && (
                <div className={cx(PAD, 'flex flex-wrap items-center justify-center gap-6')}>
                    <Attribution c={c} />
                    <Action c={c} />
                </div>
            )}
        </div>
    )
}

const BigQuote = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 py-6 @3xl:py-12">
        <span aria-hidden className="leading-none" style={{ fontFamily: 'var(--s-heading)', fontSize: 'clamp(96px, 16cqi, 180px)', color: 'var(--s-accent)', height: '0.55em' }}>“</span>
        <Statement c={c} size={52} />
        <Attribution c={c} />
        <Action c={c} />
    </div>
)

const EditorialGrid = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="grid gap-8 py-4 @3xl:grid-cols-[1fr_3fr] @3xl:gap-16 @3xl:py-10">
        <div className="flex flex-col gap-4 @3xl:pt-4">
            <span aria-hidden className="h-px w-full" style={{ background: 'var(--s-border)' }} />
            <Eyebrow c={c} />
        </div>
        <div className="flex flex-col gap-8">
            <Statement c={c} size={58} />
            <div className="flex flex-wrap items-center gap-6">
                <Attribution c={c} />
                <Action c={c} />
            </div>
        </div>
    </div>
)

const Arches = ({ content: c }: LayoutProps<StatementContent>) => (
    <div className="grid items-center gap-10 @3xl:grid-cols-[0.8fr_2fr_0.8fr] @3xl:gap-12">
        <Media media={c.media} label="a photo" className="mx-auto hidden aspect-[3/5] w-full max-w-[220px] @3xl:block" style={{ borderRadius: '999px 999px 0 0' }} kenburns />
        <div className="flex flex-col items-center gap-7 text-center">
            <Eyebrow c={c} />
            <Statement c={c} size={52} />
            <Attribution c={c} className="justify-center" />
            <Action c={c} />
        </div>
        <Media media={c.media2} label="a second photo" className="mx-auto hidden aspect-[3/5] w-full max-w-[220px] @3xl:mt-24 @3xl:block" style={{ borderRadius: '999px 999px 0 0' }} kenburns />
    </div>
)

/** Words light up from faint to full as the section scrolls through the screen. */
const ScrollHighlight = ({ content: c }: LayoutProps<StatementContent>) => {
    const ref = useRef<HTMLDivElement>(null)
    const { editing, still } = useBuilder()
    // Words and the spaces between them, as typed (an accent word can sit right before a period).
    const tokens = accentSegments(textOf(c)).flatMap(seg => seg.text.split(/(\s+)/).filter(Boolean).map(w => ({ w, accent: seg.accent, space: /^\s+$/.test(w) })))

    useEffect(() => {
        const box = ref.current
        const win = box?.ownerDocument.defaultView
        if (!box || !win || still) return
        const spans = Array.from(box.querySelectorAll<HTMLElement>('[data-hl]'))
        if (win.matchMedia?.('(prefers-reduced-motion: reduce)').matches && !editing) { spans.forEach(s => (s.style.opacity = '1')); return }
        let frame = 0
        const update = () => {
            frame = 0
            const r = box.getBoundingClientRect()
            const vh = win.innerHeight
            // 0 when the text's top reaches 85% down the screen, 1 when its bottom reaches 45%.
            const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)))
            const lit = p * spans.length
            spans.forEach((s, i) => { s.style.opacity = String(0.18 + 0.82 * Math.min(1, Math.max(0, lit - i))) })
        }
        const onScroll = () => { if (!frame) frame = win.requestAnimationFrame(update) }
        update()
        win.addEventListener('scroll', onScroll, { passive: true })
        win.addEventListener('resize', onScroll)
        return () => {
            win.removeEventListener('scroll', onScroll)
            win.removeEventListener('resize', onScroll)
            if (frame) win.cancelAnimationFrame(frame)
        }
    }, [c.statement, editing, still])

    return (
        <div ref={ref} className="mx-auto flex max-w-5xl flex-col gap-8 py-10 @3xl:py-20">
            <Eyebrow c={c} />
            <Txt role="heading" as="h2" enter={false} defaults={{ font: 'heading', size: 60, weight: 400, leading: 1.12, tracking: -0.01 }}>
                {tokens.map((x, i) => x.space ? ' ' : (
                    <span key={i} data-hl="" style={{ opacity: still ? 1 : 0.18, transition: 'opacity 0.2s linear' }}>{x.accent ? <em className="aa-accent">{x.w}</em> : x.w}</span>
                ))}
            </Txt>
            <Attribution c={c} />
            <Action c={c} />
        </div>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<StatementContent>>[] = [
    Centered,
    LeftHuge,
    InlinePhoto,
    SplitPhoto,
    OverPhoto,
    Marquee,
    BigQuote,
    EditorialGrid,
    Arches,
    ScrollHighlight,
]

export const StatementSection: SectionDefinition<StatementContent> = {
    type: 'Statement',
    label: 'Statement',
    description: 'One big sentence about how you work, set like a magazine.',
    icon: Quote,
    wireframeId: 'statement',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Statement' },
        { id: 'attribution', label: 'Signature line' },
        { id: 'button', label: 'Button' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', placeholder: 'e.g. Our philosophy', max: 60 },
        { kind: 'textarea', key: 'statement', label: 'Statement', rows: 3, max: 220,
            help: 'One or two sentences. Put *stars* around a word to make it stand out. In "Photo in the text", type [photo] where the photo goes.' },
        { kind: 'text', key: 'attribution', label: 'Signature line', placeholder: 'e.g. Kayla, founder', max: 60 },
        { kind: 'media', key: 'media', label: 'Photo', accept: 'media' },
        { kind: 'media', key: 'media2', label: 'Second photo (Arches)', accept: 'media' },
        { kind: 'link', key: 'button', label: 'Button (optional)' },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
    fullBleed: l => l === 5 || l === 6,
    hideWhen: c => !c.statement?.trim(),
    defaultStyle: { spacing: { top: 'xl', bottom: 'xl', width: 'wide', shadow: false, border: false, dividerTop: 'none', dividerBottom: 'none' } },
    defaultAnimation: { entrance: 'fade-up', target: 'text-then-items', duration: 900 },
}
