'use client'

import { useState } from 'react'
import { BellRing, Check, Loader2 } from 'lucide-react'
import { useTurnstile } from '@/lib/abuse/useTurnstile'
import { signupForReleaseAction } from '../server/release'

/**
 * On the booking page of a business that opens a month at a time: when the
 * next dates open, and (Growth) a form to be emailed when they do.
 */
export function ReleaseBanner({ sentence, businessId, canNotify }: { sentence: string; businessId: string; canNotify: boolean }) {
    const [open, setOpen] = useState(false)
    const [email, setEmail] = useState('')
    const [firstName, setFirstName] = useState('')
    const [busy, setBusy] = useState(false)
    const [done, setDone] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const { turnstile, getToken } = useTurnstile('release_signup')

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        setBusy(true)
        setError(null)
        const r = await signupForReleaseAction({ businessId, email, firstName, turnstileToken: await getToken() })
        setBusy(false)
        if (!r.ok) { setError(r.error); return }
        setDone(true)
    }

    return (
        <div className="mb-4 p-4" data-testid="release-banner"
            style={{ backgroundColor: 'color-mix(in srgb, var(--t-primary) 10%, var(--t-card))', border: '1px solid color-mix(in srgb, var(--t-primary) 35%, var(--t-border))', borderRadius: 'var(--t-card-r)', color: 'var(--t-text)' }}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <BellRing size={18} aria-hidden style={{ color: 'var(--t-primary)' }} />
                <p className="min-w-0 flex-1 text-sm"><strong>{sentence}.</strong> Dates after that aren&apos;t open yet.</p>
                {canNotify && !open && !done && (
                    <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 text-sm font-medium"
                        style={{ backgroundColor: 'var(--t-primary)', color: 'var(--t-primary-text)', borderRadius: 'var(--t-btn-r)' }}>
                        Tell me when
                    </button>
                )}
            </div>
            {done && <p className="mt-3 flex items-center gap-2 text-sm" role="status"><Check size={15} /> You&apos;re on the list. We&apos;ll email you when they open.</p>}
            {open && !done && (
                <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                    <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" aria-label="First name" maxLength={60}
                        className="h-10 px-3 text-sm outline-none" style={{ border: '1px solid var(--t-border)', borderRadius: 'var(--t-input-r)', backgroundColor: 'var(--t-card)', color: 'var(--t-text)' }} />
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" aria-label="Email"
                        className="h-10 px-3 text-sm outline-none" style={{ border: '1px solid var(--t-border)', borderRadius: 'var(--t-input-r)', backgroundColor: 'var(--t-card)', color: 'var(--t-text)' }} />
                    <button type="submit" disabled={busy} className="flex h-10 items-center justify-center gap-2 px-4 text-sm font-medium disabled:opacity-60"
                        style={{ backgroundColor: 'var(--t-primary)', color: 'var(--t-primary-text)', borderRadius: 'var(--t-btn-r)' }}>
                        {busy && <Loader2 size={14} className="animate-spin" />} Notify me
                    </button>
                    {turnstile}
                    {error && <p role="alert" className="text-sm sm:col-span-3" style={{ color: '#C83737' }}>{error}</p>}
                </form>
            )}
        </div>
    )
}
