'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Sparkles, X } from 'lucide-react'
import { useTurnstile } from '@/lib/abuse/useTurnstile'
import { requestClaimLinkAction } from '../server/actions'

const DARK = '#0F0E0E'
const GOLD = '#C9974A'
const CORAL = '#FC6161'

/**
 * The strip over a prospect site's preview: it was made for them and it's
 * free to keep. "Claim it" (and every Book button) opens a short form that
 * emails the claim link.
 */
export function ClaimBar({ code, businessName, sent, openOnLoad, expiresAt }: {
    code: string
    businessName: string
    /** A claim link went to the owner already. */
    sent: boolean
    openOnLoad: boolean
    expiresAt: string | null
}) {
    const [open, setOpen] = useState(openOnLoad)
    const until = expiresAt ? new Date(expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : null
    return (
        <>
            <div className="relative z-[60] flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-[13px] sm:px-6" style={{ background: DARK, color: '#FFFFFF', fontFamily: 'Inter, system-ui, sans-serif' }}>
                <Sparkles size={15} color={GOLD} className="hidden shrink-0 sm:block" aria-hidden />
                <p className="min-w-0 flex-1 leading-snug">
                    <span className="font-semibold">This website was made for {businessName}.</span>{' '}
                    It&apos;s yours free{until ? `: claim it by ${until} to keep it` : ''}. Online booking turns on when you claim it.
                </p>
                <button type="button" onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold" style={{ background: CORAL, color: '#FFFFFF' }}>
                    Claim it free
                </button>
            </div>
            {open && <ClaimDialog code={code} businessName={businessName} sent={sent} onClose={() => setOpen(false)} />}
        </>
    )
}

function ClaimDialog({ code, businessName, sent, onClose }: { code: string; businessName: string; sent: boolean; onClose: () => void }) {
    const [email, setEmail] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [sentTo, setSentTo] = useState<string | null>(null)
    const { turnstile, getToken } = useTurnstile('claim_link')
    const first = useRef<HTMLInputElement>(null)

    useEffect(() => {
        first.current?.focus()
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        setBusy(true)
        setError(null)
        const token = await getToken()
        const r = await requestClaimLinkAction({ code, email, turnstileToken: token })
        setBusy(false)
        if (!r.ok) { setError(r.error); return }
        setSentTo(r.data.sentTo)
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center" style={{ background: 'rgba(15,14,14,.55)', fontFamily: 'Inter, system-ui, sans-serif' }}
            onClick={e => { if (e.target === e.currentTarget) onClose() }}>
            <div role="dialog" aria-modal="true" aria-labelledby="claim-title" className="relative w-full max-w-md rounded-2xl p-6 sm:p-7" style={{ background: '#FFFFFF', color: '#1A1818' }}>
                <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full p-2" style={{ color: '#6F6863' }}><X size={18} /></button>
                {sentTo ? (
                    <>
                        <h2 id="claim-title" className="text-2xl" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Check your email</h2>
                        <p className="mt-3 text-[15px] leading-relaxed" style={{ color: '#3A3532' }}>
                            We sent the link to claim {businessName} to <strong>{sentTo}</strong>. Open it to set your password, and your site goes live with online booking.
                        </p>
                        <button type="button" onClick={onClose} className="mt-6 h-11 w-full rounded-full text-sm font-semibold" style={{ background: DARK, color: '#FFFFFF' }}>Done</button>
                    </>
                ) : (
                    <form onSubmit={submit}>
                        <h2 id="claim-title" className="pr-8 text-2xl leading-tight" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Make this website yours</h2>
                        <p className="mt-3 text-[15px] leading-relaxed" style={{ color: '#3A3532' }}>
                            {sent
                                ? 'We already emailed you a link to claim it. Enter your email and we’ll send it again.'
                                : 'Enter your email and we’ll send you a link. You only set a password: your services, hours and site are already done.'}
                        </p>
                        <label className="mt-5 block text-sm font-medium" htmlFor="claim-email">Email</label>
                        <input id="claim-email" ref={first} type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}
                            className="mt-1.5 h-11 w-full rounded-xl px-3.5 text-[15px] outline-none" style={{ border: '1px solid #E8E2D6' }} />
                        {turnstile}
                        {error && <p role="alert" className="mt-3 text-sm" style={{ color: '#C83737' }}>{error}</p>}
                        <button type="submit" disabled={busy} className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-60" style={{ background: CORAL, color: '#FFFFFF' }}>
                            {busy && <Loader2 size={15} className="animate-spin" />} Email me the link
                        </button>
                        <p className="mt-3 text-center text-xs" style={{ color: '#6F6863' }}>Free. No card needed.</p>
                    </form>
                )}
            </div>
        </div>
    )
}
