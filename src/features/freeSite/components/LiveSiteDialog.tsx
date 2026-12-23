'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Copy, ExternalLink, Loader2, PartyPopper } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { BRAND, SERIF } from '@/features/welcomeSetup/components/shared'
import { publishFreeSiteAction } from '../server/actions'

/**
 * First dashboard visit after signing up at /free-booking: puts their site
 * live, then says so, with the link to view or copy. Closing it starts the
 * usual onboarding.
 */
export function LiveSiteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const [state, setState] = useState<{ kind: 'publishing' } | { kind: 'live'; url: string } | { kind: 'error'; message: string }>({ kind: 'publishing' })
    const [copied, setCopied] = useState(false)

    const publish = () => {
        setState({ kind: 'publishing' })
        publishFreeSiteAction()
            .then(res => setState(res.ok ? { kind: 'live', url: res.data.url } : { kind: 'error', message: res.error }))
            .catch(() => setState({ kind: 'error', message: 'Your site couldn’t go live just now. Check your connection and try again.' }))
    }
    useEffect(() => { if (open) publish() }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

    const copy = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        } catch { /* clipboard blocked: the link is shown to copy by hand */ }
    }

    return (
        <Dialog open={open} onOpenChange={() => { }}>
            <DialogContent
                showCloseButton={false}
                onEscapeKeyDown={e => e.preventDefault()}
                onPointerDownOutside={e => e.preventDefault()}
                className="w-[calc(100vw-2rem)] max-w-md gap-0 rounded-2xl p-6 sm:p-7"
                style={{ border: `1px solid ${BRAND.border}`, backgroundColor: '#FFFFFF' }}
            >
                {state.kind === 'publishing' && (
                    <div className="flex flex-col items-center gap-3 py-8 text-center">
                        <Loader2 size={24} className="animate-spin" color={BRAND.warm} />
                        <DialogTitle style={{ fontFamily: SERIF, fontSize: 20, color: BRAND.ink }}>Putting your site live…</DialogTitle>
                        <DialogDescription className="text-sm" style={{ color: BRAND.warm }}>This takes a few seconds.</DialogDescription>
                    </div>
                )}
                {state.kind === 'live' && (
                    <div className="flex flex-col gap-5">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: 'rgba(252,97,97,0.1)' }}>
                            <PartyPopper size={24} color={BRAND.coral} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: BRAND.coral }}>Published</p>
                            <DialogTitle className="mt-1" style={{ fontFamily: SERIF, fontSize: 24, color: BRAND.ink, lineHeight: 1.2 }}>Your site is live</DialogTitle>
                            <DialogDescription className="mt-2 text-sm leading-relaxed" style={{ color: BRAND.warm }}>
                                Clients can book you from it now. Share the link in your bio and DMs. Next, a few quick steps
                                finish setting up your booking system.
                            </DialogDescription>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl px-3 py-2.5" style={{ backgroundColor: BRAND.cream, border: `1px solid ${BRAND.border}` }}>
                            <span className="min-w-0 flex-1 truncate text-sm font-medium" style={{ color: BRAND.ink }}>{state.url.replace(/^https?:\/\//, '')}</span>
                            <button type="button" onClick={() => copy(state.url)} className="flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium"
                                style={{ border: `1px solid ${BRAND.border}`, backgroundColor: '#FFFFFF', color: BRAND.ink }}>
                                {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy link</>}
                            </button>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <a href={state.url} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium"
                                style={{ border: `1px solid ${BRAND.border}`, color: BRAND.ink }}>
                                <ExternalLink size={14} /> View site
                            </a>
                            <button type="button" onClick={onClose} className="flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium"
                                style={{ backgroundColor: BRAND.dark, color: '#FFFFFF' }}>
                                Continue setup <ArrowRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
                {state.kind === 'error' && (
                    <div className="flex flex-col gap-4">
                        <DialogTitle style={{ fontFamily: SERIF, fontSize: 20, color: BRAND.ink }}>Your site isn’t live yet</DialogTitle>
                        <DialogDescription className="text-sm leading-relaxed" style={{ color: BRAND.error }}>{state.message}</DialogDescription>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <Link href="/dashboard/booking-site" onClick={onClose} className="flex h-9 items-center rounded-full px-4 text-sm font-medium"
                                style={{ border: `1px solid ${BRAND.border}`, color: BRAND.ink }}>
                                Open Website
                            </Link>
                            <button type="button" onClick={publish} className="h-9 rounded-full px-4 text-sm font-medium" style={{ backgroundColor: BRAND.dark, color: '#FFFFFF' }}>
                                Try again
                            </button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
