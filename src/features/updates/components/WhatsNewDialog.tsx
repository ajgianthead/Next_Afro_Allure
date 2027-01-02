'use client'

import { useRouter } from 'next/navigation'
import { CalendarCheck2, CalendarPlus, ChevronRight, Hourglass, Image as ImageIcon, LayoutTemplate, MessageCircle, ReceiptText, Tag, type LucideIcon } from 'lucide-react'
import { LATEST_RELEASE, type ReleaseIcon } from '../releases'
import { primaryButton, UpdateDialog } from './UpdateDialog'

const ICONS: Record<ReleaseIcon, LucideIcon> = {
    requests: CalendarCheck2,
    website: LayoutTemplate,
    scheduling: Hourglass,
    refunds: ReceiptText,
    deals: Tag,
    share: ImageIcon,
    calendar: CalendarPlus,
    messages: MessageCircle,
}

/** The newest update, shown once on its own and any time from Help & Tours. */
export function WhatsNewDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const router = useRouter()
    const r = LATEST_RELEASE
    return (
        <UpdateDialog
            open={open}
            onClose={onClose}
            eyebrow={`What’s new · ${r.date}`}
            title={r.title}
            intro={r.intro}
            footer={<button type="button" onClick={onClose} className={primaryButton} style={{ backgroundColor: '#FC6161', color: '#0F0E0E' }}>Got it</button>}
        >
            <ul data-testid="whats-new">
                {r.items.map(item => {
                    const Icon = ICONS[item.icon]
                    const inner = (
                        <>
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: '#FAF0EA', color: '#B4372F' }}><Icon size={20} strokeWidth={1.75} /></span>
                            <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold" style={{ color: '#1A1818' }}>
                                    {item.title}
                                    {item.growth && <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: 'rgba(201,151,74,0.15)', color: '#7A5114' }}>Growth</span>}
                                </span>
                                <span className="mt-0.5 block text-sm leading-relaxed" style={{ color: '#6F6863' }}>{item.body}</span>
                            </span>
                            {item.href && <ChevronRight size={18} className="shrink-0" style={{ color: '#B8AFA3' }} />}
                        </>
                    )
                    return (
                        <li key={item.title}>
                            {item.href ? (
                                <button type="button" onClick={() => { onClose(); router.push(item.href!) }} className="flex w-full items-center gap-4 rounded-2xl p-3 text-left transition-colors hover:bg-[#FAF7F2]">{inner}</button>
                            ) : <div className="flex items-center gap-4 p-3">{inner}</div>}
                        </li>
                    )
                })}
            </ul>
        </UpdateDialog>
    )
}
