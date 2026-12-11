'use client'

import { Footprints } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder } from '../render/context'
import { resolveHref } from '../render/links'
import { Btn, cx, Item, Media, Txt } from '../render/primitives'
import type { LayoutProps, LinkValue, SectionDefinition } from './types'

export interface ExperienceStep {
    title: string
    text: string
    /** e.g. "15 min" */
    time: string
    media: SiteMedia | null
}

export interface ExperienceContent {
    eyebrow: string
    heading: string
    intro: string
    steps: ExperienceStep[]
    button: LinkValue
}

const DEFAULT: ExperienceContent = {
    eyebrow: 'The experience',
    heading: 'Your appointment, *step by step*',
    intro: '',
    steps: [
        { title: 'Consultation', text: 'We talk through the look you want, your hair’s history and how you wear it day to day.', time: '', media: null },
        { title: 'Preparation', text: 'A gentle cleanse and treatment so your hair starts healthy.', time: '', media: null },
        { title: 'The craft', text: 'Unhurried, precise work, with breaks whenever you need them.', time: '', media: null },
        { title: 'The finish', text: 'Styling, care advice for the weeks ahead, and photos before you go.', time: '', media: null },
    ],
    button: { label: 'Book your appointment', href: 'book' },
}

// ─── Shared pieces ───────────────────────────────────────────────────────────

const stepsOf = (c: ExperienceContent) => (c.steps ?? []).filter(s => s.title || s.text)

function Header({ c, center, className }: { c: ExperienceContent; center?: boolean; className?: string }) {
    if (!c.eyebrow && !c.heading && !c.intro) return null
    return (
        <div className={cx('flex flex-col gap-3', center && 'items-center text-center', className)}>
            {c.eyebrow && <Txt role="eyebrow" defaults={{ size: 12, weight: 600, case: 'upper', tracking: 0.28 }} className="!text-[color:var(--s-accent-text)]">{c.eyebrow}</Txt>}
            {c.heading && <Txt role="heading" as="h2" defaults={{ font: 'heading', size: 48, weight: 400, leading: 1.08 }}>{c.heading}</Txt>}
            {c.intro && <Txt role="intro" defaults={{ size: 17, leading: 1.6 }} className={cx('max-w-xl !text-[color:var(--s-muted)]', center && 'mx-auto')}>{c.intro}</Txt>}
        </div>
    )
}

function Action({ c, center, className }: { c: ExperienceContent; center?: boolean; className?: string }) {
    const { bookHref } = useBuilder()
    if (!c.button?.label) return null
    return <div className={cx('flex', center && 'justify-center', className)}><Btn href={resolveHref(c.button.href, bookHref)}>{c.button.label}</Btn></div>
}

const Num = ({ i, size = 13, className }: { i: number; size?: number; className?: string }) =>
    <Txt role="number" enter={false} defaults={{ font: size > 20 ? 'heading' : undefined, size, weight: size > 20 ? 400 : 600, tracking: size > 20 ? 0 : 0.2 }} className={cx('!text-[color:var(--s-accent-text)] tabular-nums', className)}>{String(i + 1).padStart(2, '0')}</Txt>
const Title = ({ s, size = 24 }: { s: ExperienceStep; size?: number }) =>
    <Txt role="title" as="h3" defaults={{ font: 'heading', size, weight: 400, leading: 1.15 }}>{s.title}</Txt>
const Text = ({ s, className }: { s: ExperienceStep; className?: string }) =>
    s.text ? <Txt role="text" defaults={{ size: 15.5, leading: 1.65 }} className={cx('!text-[color:var(--s-muted)]', className)}>{s.text}</Txt> : null
const Time = ({ s }: { s: ExperienceStep }) =>
    s.time ? <Txt role="time" defaults={{ size: 12, weight: 500, case: 'upper', tracking: 0.18 }} className="!text-[color:var(--s-muted)]">{s.time}</Txt> : null

// ─── Layouts ─────────────────────────────────────────────────────────────────

const Columns = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="flex flex-col gap-12">
            <Header c={c} center />
            <ol className={cx('grid gap-x-8 gap-y-10 @xl:grid-cols-2', steps.length >= 4 ? '@4xl:grid-cols-4' : '@4xl:grid-cols-3')}>
                {steps.map((s, i) => (
                    <Item as="li" key={i} className="flex flex-col gap-3 border-t pt-5" style={{ borderColor: 'var(--s-border)' }}>
                        <Num i={i} /><Title s={s} /><Text s={s} /><Time s={s} />
                    </Item>
                ))}
            </ol>
            <Action c={c} center />
        </div>
    )
}

const Timeline = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-12">
            <Header c={c} />
            <ol className="relative flex flex-col gap-10 pl-10">
                <span aria-hidden className="absolute bottom-2 left-[7px] top-2 w-px" style={{ background: 'var(--s-border)' }} />
                {steps.map((s, i) => (
                    <Item as="li" key={i} className="relative flex flex-col gap-2">
                        <span aria-hidden className="absolute -left-10 top-1.5 h-[15px] w-[15px] rounded-full" style={{ border: '1px solid var(--s-accent)', background: 'var(--s-bg)' }} />
                        <div className="flex items-baseline gap-3"><Num i={i} /><Time s={s} /></div>
                        <Title s={s} size={28} /><Text s={s} />
                    </Item>
                ))}
            </ol>
            <Action c={c} />
        </div>
    )
}

const PhotoRows = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="flex flex-col gap-14 @3xl:gap-20">
            <Header c={c} center />
            {steps.map((s, i) => (
                <Item key={i} className="grid items-center gap-6 @3xl:grid-cols-2 @3xl:gap-16">
                    <Media media={s.media} label="a photo of this step" className={cx('aspect-[4/3] w-full', i % 2 === 1 && '@3xl:order-2')} />
                    <div className="flex flex-col gap-3"><Num i={i} size={44} /><Title s={s} size={34} /><Text s={s} className="max-w-md" /><Time s={s} /></div>
                </Item>
            ))}
            <Action c={c} center />
        </div>
    )
}

const StickyHeading = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="grid gap-10 @3xl:grid-cols-[1fr_1.4fr] @3xl:gap-20">
            <div className="flex flex-col gap-8 @3xl:sticky @3xl:top-24 @3xl:self-start">
                <Header c={c} />
                <Action c={c} />
            </div>
            <ol className="flex flex-col">
                {steps.map((s, i) => (
                    <Item as="li" key={i} className="flex gap-6 border-t py-8 last:border-b" style={{ borderColor: 'var(--s-border)' }}>
                        <Num i={i} className="pt-1.5" />
                        <div className="flex flex-col gap-2"><Title s={s} size={28} /><Text s={s} /><Time s={s} /></div>
                    </Item>
                ))}
            </ol>
        </div>
    )
}

const BigNumbers = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="flex flex-col gap-12">
            <Header c={c} />
            <ol className="flex flex-col">
                {steps.map((s, i) => (
                    <Item as="li" key={i} className="grid items-baseline gap-4 border-t py-8 @3xl:grid-cols-[180px_1fr_1.2fr] @3xl:gap-10" style={{ borderColor: 'var(--s-border)' }}>
                        <Num i={i} size={72} className="leading-none" />
                        <Title s={s} size={34} />
                        <div className="flex flex-col gap-2"><Text s={s} /><Time s={s} /></div>
                    </Item>
                ))}
            </ol>
            <Action c={c} />
        </div>
    )
}

const PhotoCards = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="flex flex-col gap-12">
            <Header c={c} center />
            <ol className="grid gap-6 @xl:grid-cols-2 @4xl:grid-cols-4">
                {steps.map((s, i) => (
                    <Item as="li" key={i} card className="flex flex-col overflow-hidden">
                        <Media media={s.media} label="a photo of this step" className="aspect-[4/5] w-full" rounded={false} />
                        <div className="flex flex-col gap-2 p-5"><Num i={i} /><Title s={s} size={22} /><Text s={s} /><Time s={s} /></div>
                    </Item>
                ))}
            </ol>
            <Action c={c} center />
        </div>
    )
}

const Connected = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="flex flex-col gap-14">
            <Header c={c} center />
            <ol className={cx('grid gap-10 @3xl:gap-6', steps.length >= 4 ? '@3xl:grid-cols-4' : '@3xl:grid-cols-3')}>
                {steps.map((s, i) => (
                    <Item as="li" key={i} className="relative flex flex-col items-center gap-3 text-center">
                        {i < steps.length - 1 && <span aria-hidden className="absolute left-1/2 top-[22px] hidden h-px w-full @3xl:block" style={{ background: 'var(--s-border)' }} />}
                        <span className="relative flex h-11 w-11 items-center justify-center rounded-full" style={{ border: '1px solid var(--s-accent)', background: 'var(--s-bg)' }}><Num i={i} size={12} /></span>
                        <Title s={s} size={22} /><Text s={s} className="max-w-xs" /><Time s={s} />
                    </Item>
                ))}
            </ol>
            <Action c={c} center />
        </div>
    )
}

/** Cards that stick and stack as you scroll, one per step. */
const Stacking = ({ content: c }: LayoutProps<ExperienceContent>) => {
    const steps = stepsOf(c)
    return (
        <div className="flex flex-col gap-10">
            <Header c={c} center />
            <ol className="flex flex-col gap-6">
                {steps.map((s, i) => (
                    <Item as="li" key={i} card className="sticky grid overflow-hidden @3xl:grid-cols-[1fr_1.1fr]" style={{ top: `${80 + i * 18}px` }}>
                        <div className="flex flex-col justify-center gap-3 p-7 @3xl:p-12"><Num i={i} size={56} /><Title s={s} size={36} /><Text s={s} /><Time s={s} /></div>
                        <Media media={s.media} label="a photo of this step" className="aspect-[16/10] w-full @3xl:aspect-auto @3xl:min-h-[340px]" rounded={false} />
                    </Item>
                ))}
            </ol>
            <Action c={c} center />
        </div>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<ExperienceContent>>[] = [
    Columns,
    Timeline,
    PhotoRows,
    StickyHeading,
    BigNumbers,
    PhotoCards,
    Connected,
    Stacking,
]

export const ExperienceSection: SectionDefinition<ExperienceContent> = {
    type: 'Experience',
    label: 'The experience',
    description: 'What happens at an appointment, step by step.',
    icon: Footprints,
    wireframeId: 'experience',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Heading' },
        { id: 'intro', label: 'Intro text' },
        { id: 'number', label: 'Step numbers' },
        { id: 'title', label: 'Step names' },
        { id: 'text', label: 'Step text' },
        { id: 'time', label: 'Step times' },
        { id: 'button', label: 'Button' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', placeholder: 'The experience', max: 60 },
        { kind: 'text', key: 'heading', label: 'Heading', max: 100 },
        { kind: 'textarea', key: 'intro', label: 'Intro (optional)', rows: 2, max: 240 },
        { kind: 'list', key: 'steps', label: 'Steps', itemLabel: 'Step', max: 6, empty: { title: '', text: '', time: '', media: null },
            fields: [
                { kind: 'text', key: 'title', label: 'Name', placeholder: 'e.g. Consultation', max: 50 },
                { kind: 'textarea', key: 'text', label: 'What happens', rows: 2, max: 200 },
                { kind: 'text', key: 'time', label: 'How long (optional)', placeholder: 'e.g. 15 min', max: 20 },
                { kind: 'media', key: 'media', label: 'Photo (some layouts)', accept: 'media' },
            ] },
        { kind: 'link', key: 'button', label: 'Button (optional)' },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
    hideWhen: c => stepsOf(c).length === 0,
    defaultStyle: { spacing: { top: 'xl', bottom: 'xl', width: 'wide', shadow: false, border: false, dividerTop: 'none', dividerBottom: 'none' } },
}
