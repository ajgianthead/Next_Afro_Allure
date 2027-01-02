'use client'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'

/**
 * The window "What's new" and the terms update share: a dark header, a
 * scrolling list, and the buttons always in view. `locked` takes away every
 * way to close it except its own buttons.
 */
export function UpdateDialog({ open, onClose, locked = false, eyebrow, title, intro, footer, children }: {
    open: boolean
    onClose?: () => void
    locked?: boolean
    eyebrow: string
    title: string
    intro: string
    footer: React.ReactNode
    children: React.ReactNode
}) {
    const stay = (e: Event) => { if (locked) e.preventDefault() }
    return (
        <Dialog open={open} onOpenChange={o => { if (!o && !locked) onClose?.() }}>
            <DialogContent
                showCloseButton={false}
                onEscapeKeyDown={stay}
                onPointerDownOutside={stay}
                onInteractOutside={stay}
                // Start at the top, not on a link halfway down the list.
                onOpenAutoFocus={e => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus() }}
                className="flex max-h-[88dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl p-0 outline-none"
                style={{ border: 'none', outline: 'none', backgroundColor: '#FFFFFF' }}
            >
                <UpdateHeader eyebrow={eyebrow} title={title} intro={intro} Title={DialogTitle} Description={DialogDescription} />
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5" tabIndex={0} role="region" aria-label={title}>
                    {children}
                </div>
                <footer className="shrink-0 px-6 pb-6 pt-4 sm:px-8" style={{ borderTop: '1px solid #F0EBE3' }}>{footer}</footer>
            </DialogContent>
        </Dialog>
    )
}

/** The dark top of the window. Inside a dialog the title and intro are the dialog's own, for screen readers. */
export function UpdateHeader({ eyebrow, title, intro, Title = 'h2', Description = 'p' }: {
    eyebrow: string
    title: string
    intro: string
    Title?: React.ElementType
    Description?: React.ElementType
}) {
    return (
        <header className="relative shrink-0 overflow-hidden px-6 pb-6 pt-7 sm:px-8" style={{ backgroundColor: '#0F0E0E' }}>
            <Sunburst />
            <p className="relative text-xs font-medium" style={{ color: '#E0B36B' }}>{eyebrow}</p>
            <Title className="relative mt-2 pr-14 text-balance" style={{ fontFamily: SERIF, fontSize: 28, lineHeight: 1.15, fontWeight: 500, color: '#FAF7F2' }}>{title}</Title>
            <Description className="relative mt-2 max-w-[40ch] text-sm leading-relaxed" style={{ color: '#CFC8BF' }}>{intro}</Description>
        </header>
    )
}

/** The logo's rays, cropped into the header's corner. */
function Sunburst() {
    const rays = Array.from({ length: 28 }, (_, i) => (i * 360) / 28)
    return (
        <svg aria-hidden viewBox="-100 -100 200 200" className="absolute -right-14 -top-14 h-36 w-36 sm:-right-16 sm:-top-16 sm:h-44 sm:w-44" style={{ color: '#FC6161', opacity: 0.7 }}>
            {rays.map(a => (
                <g key={a} transform={`rotate(${a})`}>
                    <line x1="0" y1="-26" x2="0" y2="-82" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="0" cy="-90" r="2.6" fill="currentColor" />
                </g>
            ))}
        </svg>
    )
}

export const primaryButton = 'flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition-opacity hover:opacity-85 disabled:opacity-40'
