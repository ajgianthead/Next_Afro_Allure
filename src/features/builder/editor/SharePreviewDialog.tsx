'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { emailPreviewAction, previewLinkAction, type PreviewTarget } from '@/features/admin/server/preview'

/**
 * Share preview (admin building a site): the preview link to copy or open,
 * and a form to email it. A site before signup is emailed with its claim link
 * (Send to owner), so it also asks how they agreed.
 */
export function SharePreviewDialog({ target, onClose }: { target: PreviewTarget; onClose: () => void }) {
    const [url, setUrl] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [email, setEmail] = useState('')
    const [note, setNote] = useState('')
    const [consent, setConsent] = useState('')
    const [copied, setCopied] = useState(false)
    const [sending, setSending] = useState(false)
    const [sentTo, setSentTo] = useState<string | null>(null)
    const prospect = target.kind === 'prospect'

    useEffect(() => {
        previewLinkAction(target).then(r => {
            if (!r.ok) { setError(r.error); return }
            setUrl(r.data.url)
            setEmail(r.data.email ?? '')
        }).catch(() => setError('Could not make the link. Check your connection.'))
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, []) // eslint-disable-line react-hooks/exhaustive-deps

    async function copy() {
        if (!url) return
        try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* blocked */ }
    }

    async function send(e: React.FormEvent) {
        e.preventDefault()
        setSending(true)
        const r = await emailPreviewAction(target, { email, note, consentNote: consent }).catch(() => ({ ok: false as const, error: 'The email didn’t send. Check your connection.' }))
        setSending(false)
        if (!r.ok) { toast.error(r.error); return }
        setSentTo(email.trim())
    }

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: 'rgba(15,14,14,.45)' }} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
            <div role="dialog" aria-modal="true" aria-labelledby="share-title" className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                <button type="button" onClick={onClose} aria-label="Close" className="bld-icon-btn absolute right-3 top-3"><X size={17} /></button>
                <h2 id="share-title" className="pr-8 text-[18px] font-semibold">Share a preview</h2>
                <p className="mt-1 text-[13px]" style={{ color: 'var(--b-muted)' }}>
                    {prospect
                        ? 'Anyone with the link sees the site as it is now, with a bar to claim it. It isn’t listed on Google.'
                        : 'Anyone with the link sees your latest draft, even before it’s published. It isn’t listed on Google.'}
                </p>

                <div className="mt-4 flex items-center gap-2">
                    <input readOnly value={url ?? (error ? '' : 'Making the link…')} aria-label="Preview link" className="bld-input min-w-0 flex-1 text-[13px]" onFocus={e => e.currentTarget.select()} />
                    <button type="button" className="bld-btn" onClick={copy} disabled={!url} aria-label="Copy the link">{copied ? <Check size={14} /> : <Copy size={14} />}</button>
                    <a href={url ?? undefined} target="_blank" rel="noreferrer" className="bld-btn" aria-label="Open the preview" aria-disabled={!url}><ExternalLink size={14} /></a>
                </div>
                {error && <p role="alert" className="mt-2 text-[13px]" style={{ color: 'var(--b-coral)' }}>{error}</p>}

                {sentTo ? (
                    <p className="mt-5 rounded-lg p-3 text-[13px]" role="status" style={{ background: '#EAF6EE', color: '#1F6B3A' }}>
                        Sent to {sentTo}.{prospect ? ' It includes their claim link.' : ' Replies come to your email.'}
                    </p>
                ) : (
                    <form onSubmit={send} className="mt-5 grid gap-3 border-t pt-4" style={{ borderColor: 'var(--b-line)' }}>
                        <p className="text-[13px] font-semibold">Email it</p>
                        <label className="grid gap-1 text-[12px]" style={{ color: 'var(--b-muted)' }}>
                            Their email
                            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="bld-input text-[14px]" />
                        </label>
                        {prospect ? (
                            <label className="grid gap-1 text-[12px]" style={{ color: 'var(--b-muted)' }}>
                                How they agreed
                                <input required value={consent} placeholder="Instagram DM, Dec 9" onChange={e => setConsent(e.target.value)} className="bld-input text-[14px]" />
                            </label>
                        ) : (
                            <label className="grid gap-1 text-[12px]" style={{ color: 'var(--b-muted)' }}>
                                Note (optional)
                                <textarea rows={2} value={note} maxLength={500} placeholder="I added your new loc styles." onChange={e => setNote(e.target.value)} className="bld-input text-[14px]" />
                            </label>
                        )}
                        <button type="submit" className="bld-btn justify-center" data-primary="" disabled={sending || !url}>
                            {sending && <Loader2 size={14} className="animate-spin" />} {prospect ? 'Send preview and claim link' : 'Send preview'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    )
}
