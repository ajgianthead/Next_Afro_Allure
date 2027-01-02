'use client'

import { useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { signOutAction } from '@/app/(auth)/actions'
import { agreeToTermsAction } from '../server/actions'
import { TERMS_CHANGES, TERMS_EFFECTIVE, TERMS_VERSION } from '../terms'
import { primaryButton, UpdateDialog } from './UpdateDialog'

const link = 'font-medium underline underline-offset-2'

/**
 * Updated terms: stays open until the owner agrees (or signs out). Their
 * booking page keeps working for clients meanwhile.
 */
export function TermsDialog({ open, onAgreed }: { open: boolean; onAgreed: () => void }) {
    const [ticked, setTicked] = useState(false)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const agree = async () => {
        setSaving(true)
        setError(null)
        const res = await agreeToTermsAction(TERMS_VERSION).catch(() => ({ ok: false as const, error: 'We couldn’t save that. Check your connection and try again.' }))
        setSaving(false)
        if (res.ok) onAgreed()
        else setError(res.error)
    }

    return (
        <UpdateDialog
            open={open}
            locked
            eyebrow={`Effective ${TERMS_EFFECTIVE}`}
            title="We updated our terms"
            intro="Please read and agree to keep using your dashboard. Clients can still book you in the meantime."
            footer={
                <div className="flex flex-col gap-4">
                    <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed" style={{ color: '#1A1818' }}>
                        <input type="checkbox" checked={ticked} onChange={e => setTicked(e.target.checked)} className="peer sr-only" />
                        <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-[#C9974A] peer-focus-visible:ring-offset-2" style={ticked ? { backgroundColor: '#0F0E0E' } : { border: '1.5px solid #6F6863' }}>
                            {ticked && <Check size={13} strokeWidth={3} color="#FFFFFF" />}
                        </span>
                        <span>
                            I’ve read and agree to the{' '}
                            <a href="/terms" target="_blank" rel="noopener" className={link}>Terms of Service</a> and{' '}
                            <a href="/privacy" target="_blank" rel="noopener" className={link}>Privacy Policy</a>.
                        </span>
                    </label>
                    {error && <p role="alert" className="text-sm" style={{ color: '#DC2626' }}>{error}</p>}
                    <button type="button" disabled={!ticked || saving} onClick={agree} className={primaryButton} style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF' }}>
                        {saving && <Loader2 size={15} className="animate-spin" />} Agree and continue
                    </button>
                    <button type="button" onClick={() => signOutAction()} className="self-center text-sm hover:underline" style={{ color: '#6F6863' }}>Not now, sign me out</button>
                </div>
            }
        >
            <dl data-testid="terms-changes">
                {TERMS_CHANGES.map(c => (
                    <div key={c.title} className="p-3">
                        <dt className="text-[15px] font-semibold" style={{ color: '#1A1818' }}>{c.title}</dt>
                        <dd className="mt-0.5 text-sm leading-relaxed" style={{ color: '#6F6863' }}>{c.body}</dd>
                    </div>
                ))}
            </dl>
        </UpdateDialog>
    )
}
