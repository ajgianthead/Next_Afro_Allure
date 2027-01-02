'use client'

import Link from 'next/link'
import Markdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { CalendarCheck2, CalendarPlus, ChevronRight, CreditCard, Gift, Hourglass, Image as ImageIcon, LayoutTemplate, MessageCircle, ReceiptText, Smartphone, Sparkles, Tag, Users, Wrench, Zap, type LucideIcon } from 'lucide-react'
import { parseUpdate, safeHref, type UpdateIcon } from '../markup'

export const UPDATE_ICON_COMPONENTS: Record<UpdateIcon, LucideIcon> = {
    requests: CalendarCheck2,
    website: LayoutTemplate,
    scheduling: Hourglass,
    refunds: ReceiptText,
    deals: Tag,
    share: ImageIcon,
    calendar: CalendarPlus,
    messages: MessageCircle,
    payments: CreditCard,
    clients: Users,
    gift: Gift,
    phone: Smartphone,
    speed: Zap,
    fix: Wrench,
    new: Sparkles,
}

/** Opens a page here (closing the window) or another site in a new tab. */
function UpdateLink({ href, onNavigate, className, children }: { href: string; onNavigate?: () => void; className: string; children: React.ReactNode }) {
    return href.startsWith('/')
        ? <Link href={href} onClick={onNavigate} className={className}>{children}</Link>
        : <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
}

/** Markdown in the update's look. Raw HTML is never rendered. */
function Prose({ children, onNavigate }: { children: string; onNavigate?: () => void }) {
    const components: Components = {
        p: ({ children }) => <p className="mt-1 first:mt-0">{children}</p>,
        strong: ({ children }) => <strong className="font-semibold" style={{ color: '#1A1818' }}>{children}</strong>,
        ul: ({ children }) => <ul className="mt-1 list-disc pl-5">{children}</ul>,
        ol: ({ children }) => <ol className="mt-1 list-decimal pl-5">{children}</ol>,
        h1: ({ children }) => <p className="mt-2 text-[15px] font-semibold first:mt-0" style={{ color: '#1A1818' }}>{children}</p>,
        h3: ({ children }) => <p className="mt-2 text-sm font-semibold first:mt-0" style={{ color: '#1A1818' }}>{children}</p>,
        hr: () => <hr className="my-3" style={{ borderColor: '#F0EBE3' }} />,
        // eslint-disable-next-line @next/next/no-img-element
        img: ({ src, alt }) => (typeof src === 'string' && safeHref(src) ? <img src={src} alt={alt ?? ''} loading="lazy" className="mt-2 w-full rounded-xl" /> : null),
        a: ({ href, children }) => {
            const safe = safeHref(href)
            // Above the row's own link, so it can be pressed by itself.
            return safe ? <UpdateLink href={safe} onNavigate={onNavigate} className="relative z-10 font-medium text-[#1A1818] underline underline-offset-2">{children}</UpdateLink> : <>{children}</>
        },
    }
    return <div className="text-sm leading-relaxed break-words" style={{ color: '#6F6863' }}><Markdown remarkPlugins={[remarkBreaks]} components={components}>{children}</Markdown></div>
}

/** An update's text: a lead, then one row per "##" heading. */
export function UpdateBody({ markup, onNavigate }: { markup: string; onNavigate?: () => void }) {
    const { lead, sections } = parseUpdate(markup)
    return (
        <>
            {lead && <div className="p-3"><Prose onNavigate={onNavigate}>{lead}</Prose></div>}
            {sections.length > 0 && (
                <ul data-testid="whats-new">
                    {sections.map((s, i) => {
                        const Icon = UPDATE_ICON_COMPONENTS[s.icon]
                        return (
                            <li key={i} className={`relative flex items-start gap-4 rounded-2xl p-3 ${s.href ? 'transition-colors hover:bg-[#FAF7F2]' : ''}`}>
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: '#FAF0EA', color: '#B4372F' }}><Icon size={20} strokeWidth={1.75} /></span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2 text-[15px] font-semibold" style={{ color: '#1A1818' }}>
                                        {s.href ? <UpdateLink href={s.href} onNavigate={onNavigate} className="after:absolute after:inset-0 after:rounded-2xl">{s.title}</UpdateLink> : s.title}
                                        {s.growth && <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'rgba(201,151,74,0.15)', color: '#7A5114' }}>Growth</span>}
                                    </div>
                                    {s.body && <div className="mt-0.5"><Prose onNavigate={onNavigate}>{s.body}</Prose></div>}
                                </div>
                                {s.href && <ChevronRight size={18} className="shrink-0 self-center" style={{ color: '#B8AFA3' }} />}
                            </li>
                        )
                    })}
                </ul>
            )}
        </>
    )
}
