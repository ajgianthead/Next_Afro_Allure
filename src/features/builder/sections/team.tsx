'use client'

import { useState } from 'react'
import { Instagram, Users } from 'lucide-react'
import type { SiteMedia } from '@/features/siteBuilder/siteData'
import { useBuilder } from '../render/context'
import { Btn, cx, Item, Media, Txt } from '../render/primitives'
import { resolveHref } from '../render/links'
import { EditorNote, Header } from './shared'
import type { LayoutProps, LinkValue, SectionDefinition } from './types'

export interface TeamContent {
    eyebrow: string
    heading: string
    intro: string
    members: { name: string; role: string; bio: string; media: SiteMedia | null; instagram: string }[]
    button: LinkValue
}

const DEFAULT: TeamContent = {
    eyebrow: 'The team',
    heading: 'Meet the *team*',
    intro: '',
    members: [],
    button: { label: '', href: 'book' },
}

type Member = TeamContent['members'][number]

// ─── Shared pieces ───────────────────────────────────────────────────────────

function useMembers(c: TeamContent, min = 3): Member[] {
    const { editing } = useBuilder()
    const list = (c.members ?? []).filter(m => m.name || m.media)
    if (!editing || list.length >= min) return list
    return [...list, ...Array.from({ length: min - list.length }, (_, i) => ({ name: `Team member ${list.length + i + 1}`, role: 'Stylist', bio: '', media: null, instagram: '' }))]
}

const MemberName = ({ m, size = 20, script, className }: { m: Member; size?: number; script?: boolean; className?: string }) =>
    <Txt role="name" as="h3" defaults={script ? { font: 'script', size: size * 1.5, leading: 1 } : { font: 'heading', size, weight: 600, leading: 1.2 }} className={className}>{m.name}</Txt>
const Role = ({ m, className }: { m: Member; className?: string }) =>
    m.role ? <Txt role="role" as="span" defaults={{ size: 12.5, weight: 600, case: 'upper', tracking: 0.16 }} className={cx('!text-[color:var(--s-accent-text)]', className)}>{m.role}</Txt> : null
const Bio = ({ m, className }: { m: Member; className?: string }) =>
    m.bio ? <Txt role="bio" defaults={{ size: 15, leading: 1.6 }} className={cx('!text-[color:var(--s-muted)]', className)}>{m.bio}</Txt> : null

function Social({ m, className }: { m: Member; className?: string }) {
    if (!m.instagram) return null
    const handle = m.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '').replace(/^@/, '')
    return (
        <a href={`https://instagram.com/${handle}`} target="_blank" rel="noreferrer" className={cx('inline-flex items-center gap-1.5 text-[13px] transition-opacity hover:opacity-70', className)}>
            <Instagram size={14} aria-hidden /> @{handle}
        </a>
    )
}

function Frame({ c, center = true, children, list }: { c: TeamContent; center?: boolean; children: React.ReactNode; list: Member[] }) {
    const { bookHref } = useBuilder()
    return (
        <div className="flex flex-col gap-10">
            <Header eyebrow={c.eyebrow} heading={c.heading} intro={c.intro} center={center} />
            {list.length ? children : <EditorNote>Add your team in Properties.</EditorNote>}
            {c.button?.label && <div className={cx('flex', center && 'justify-center')}><Btn href={resolveHref(c.button.href, bookHref)}>{c.button.label}</Btn></div>}
        </div>
    )
}

// ─── Layouts ─────────────────────────────────────────────────────────────────

const Cards = ({ content: c }: LayoutProps<TeamContent>) => {
    const list = useMembers(c)
    return (
        <Frame c={c} list={list}>
            <div className="grid gap-6 @xl:grid-cols-2 @4xl:grid-cols-3">
                {list.map((m, i) => (
                    <Item key={i} className="flex flex-col gap-3">
                        <Media media={m.media} label="a portrait" className="aspect-[4/5] w-full" />
                        <div className="flex flex-col gap-1 pt-1"><MemberName m={m} /><Role m={m} /></div>
                        <Bio m={m} />
                        <Social m={m} />
                    </Item>
                ))}
            </div>
        </Frame>
    )
}

const Circles = ({ content: c }: LayoutProps<TeamContent>) => {
    const list = useMembers(c, 4)
    return (
        <Frame c={c} list={list}>
            <div className="flex flex-wrap justify-center gap-x-10 gap-y-8">
                {list.map((m, i) => (
                    <Item key={i} className="flex w-40 flex-col items-center gap-3 text-center">
                        <Media media={m.media} label="a portrait" className="h-36 w-36 !rounded-full" />
                        <MemberName m={m} size={18} /><Role m={m} />
                    </Item>
                ))}
            </div>
        </Frame>
    )
}

const Rows = ({ content: c }: LayoutProps<TeamContent>) => {
    const list = useMembers(c, 2)
    return (
        <Frame c={c} list={list} center={false}>
            <div className="flex flex-col gap-14">
                {list.map((m, i) => (
                    <Item key={i} className="grid items-center gap-8 @3xl:grid-cols-2 @3xl:gap-14">
                        <Media media={m.media} label="a portrait" className={cx('aspect-[4/3] w-full', i % 2 === 1 && '@3xl:order-2')} />
                        <div className="flex flex-col gap-3"><Role m={m} /><MemberName m={m} size={34} /><Bio m={m} /><Social m={m} /></div>
                    </Item>
                ))}
            </div>
        </Frame>
    )
}

/** Arch-topped portraits, names signed in the script font. Growth from here on. */
const Arches = ({ content: c }: LayoutProps<TeamContent>) => {
    const list = useMembers(c)
    return (
        <Frame c={c} list={list}>
            <div className="grid grid-cols-2 gap-5 @4xl:grid-cols-4 @4xl:gap-7">
                {list.map((m, i) => (
                    <Item key={i} className={cx('flex flex-col items-center gap-2 text-center', i % 2 === 1 && '@4xl:translate-y-10')}>
                        <Media media={m.media} label="a portrait" className="aspect-[3/4.3] w-full" style={{ borderRadius: '999px 999px var(--s-radius) var(--s-radius)' }} />
                        <MemberName m={m} size={22} script className="pt-2" />
                        <Role m={m} />
                    </Item>
                ))}
            </div>
            <div className="hidden h-10 @4xl:block" aria-hidden />
        </Frame>
    )
}

/** Portraits whose bio slides up over the photo on hover (always shown on touch screens). */
const HoverBio = ({ content: c }: LayoutProps<TeamContent>) => {
    const list = useMembers(c)
    return (
        <Frame c={c} list={list}>
            <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                {list.map((m, i) => (
                    <Item key={i} className="group relative aspect-[4/5] overflow-hidden" style={{ borderRadius: 'var(--s-radius)' }}>
                        <Media media={m.media} label="a portrait" className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105" rounded={false} />
                        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 pt-16 transition-transform duration-500 [@media(hover:hover)]:translate-y-[calc(100%-6.5rem)] [@media(hover:hover)]:group-hover:translate-y-0"
                            style={{ background: 'linear-gradient(transparent, rgba(0,0,0,.78) 35%)', color: '#fff', ['--s-muted' as string]: 'rgba(255,255,255,.85)', ['--s-accent-text' as string]: '#fff' }}>
                            <MemberName m={m} size={22} /><Role m={m} /><Bio m={m} /><Social m={m} />
                        </div>
                    </Item>
                ))}
            </div>
        </Frame>
    )
}

/** One member at a time, large, with everyone's names to pick from. */
const Spotlight = ({ content: c }: LayoutProps<TeamContent>) => {
    const list = useMembers(c)
    const [i, setI] = useState(0)
    const m = list[Math.min(i, list.length - 1)]
    return (
        <div className="flex flex-col gap-10">
            <Header eyebrow={c.eyebrow} heading={c.heading} intro={c.intro} />
            {m ? (
                <div className="grid items-center gap-10 @4xl:grid-cols-[1fr_1fr_0.8fr] @4xl:gap-12">
                    <Media key={`p${i}`} media={m.media} label="a portrait" className="aa-rotator-word aspect-[4/5] w-full" />
                    <div key={`t${i}`} className="aa-rotator-word flex flex-col gap-3"><Role m={m} /><MemberName m={m} size={40} /><Bio m={m} /><Social m={m} /></div>
                    <ul className="flex flex-col border-t" style={{ borderColor: 'var(--s-border)' }} role="tablist" aria-label="Team members">
                        {list.map((x, k) => (
                            <li key={k} className="border-b" style={{ borderColor: 'var(--s-border)' }}>
                                <button type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)} className="flex w-full items-center justify-between gap-3 py-4 text-left transition-opacity hover:opacity-100" style={{ opacity: k === i ? 1 : 0.55 }}>
                                    <span className="font-[family-name:var(--s-heading)] text-[19px]">{x.name}</span>
                                    <span aria-hidden className="text-[color:var(--s-accent-text)]">{k === i ? '●' : '○'}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : <EditorNote>Add your team in Properties.</EditorNote>}
        </div>
    )
}

const LAYOUTS: React.ComponentType<LayoutProps<TeamContent>>[] = [Cards, Circles, Rows, Arches, HoverBio, Spotlight]

export const TeamSection: SectionDefinition<TeamContent> = {
    type: 'Team',
    label: 'Meet the team',
    description: 'Your stylists with a photo, title and short bio.',
    icon: Users,
    wireframeId: 'team',
    textRoles: [
        { id: 'eyebrow', label: 'Small label' },
        { id: 'heading', label: 'Heading' },
        { id: 'intro', label: 'Intro text' },
        { id: 'name', label: 'Names' },
        { id: 'role', label: 'Titles' },
        { id: 'bio', label: 'Bios' },
    ],
    fields: [
        { kind: 'text', key: 'eyebrow', label: 'Small label', placeholder: 'The team', max: 40 },
        { kind: 'text', key: 'heading', label: 'Heading', placeholder: 'Meet the team', max: 100 },
        { kind: 'textarea', key: 'intro', label: 'Intro (optional)', rows: 2, max: 300 },
        { kind: 'list', key: 'members', label: 'Team members', itemLabel: 'Member', max: 12, empty: { name: '', role: '', bio: '', media: null, instagram: '' },
            fields: [
                { kind: 'text', key: 'name', label: 'Name', max: 60 },
                { kind: 'text', key: 'role', label: 'Title', placeholder: 'Lead braider', max: 60 },
                { kind: 'textarea', key: 'bio', label: 'Short bio', rows: 3, max: 400 },
                { kind: 'media', key: 'media', label: 'Portrait', accept: 'image' },
                { kind: 'text', key: 'instagram', label: 'Instagram (optional)', placeholder: '@handle', max: 80 },
            ] },
        { kind: 'link', key: 'button', label: 'Button (optional)' },
    ],
    defaultContent: DEFAULT,
    layouts: LAYOUTS,
}
