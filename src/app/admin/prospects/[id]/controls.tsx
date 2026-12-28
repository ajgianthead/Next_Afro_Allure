'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy } from 'lucide-react'
import {
    deleteProspectAction, expireProspectNowAction, reviveProspectAction, saveProspectSettingsAction, sendProspectAction, setProspectExpiryAction,
} from '@/features/prospects/server/actions'
import { DEFAULT_EXPIRY_DAYS, expiryLabel, REVIVE_DAYS, type ExpiryDays } from '@/features/claimExpiry/expiry'
import { daysFromNow, DEFAULT_FREE_DAYS, type AdminPlanChoice } from '@/features/admin/plans'
import { slugify } from '@/lib/businessSlug'
import { ADMIN, buttonStyle, inputStyle } from '../../ui'
import { ExpiryPicker } from '../../businesses/ExpiryPicker'
import { ZONES } from '../../businesses/new/NewBusinessForm'

const input = 'rounded-lg px-3 py-2 text-sm outline-none w-full'
type Msg = { ok: boolean; text: string } | null

function Status({ msg }: { msg: Msg }) {
    return msg ? <p className="text-xs" role="status" style={{ color: msg.ok ? ADMIN.green : ADMIN.red }}>{msg.text}</p> : null
}

export function CopyLink({ url }: { url: string }) {
    const [copied, setCopied] = useState(false)
    return (
        <div className="flex items-center gap-2 min-w-0">
            <a href={url} target="_blank" rel="noreferrer" className="text-sm underline truncate min-w-0" style={{ color: ADMIN.cream }}>{url}</a>
            <button type="button" aria-label="Copy the link" className="shrink-0 rounded-lg p-2" style={buttonStyle(false)}
                onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* blocked */ } }}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
        </div>
    )
}

export function SendToOwner({ id, email: initialEmail, consentNote, sentAt, sendCount, hasPage }: {
    id: string; email: string | null; consentNote: string | null; sentAt: string | null; sendCount: number; hasPage: boolean
}) {
    const router = useRouter()
    const [email, setEmail] = useState(initialEmail ?? '')
    const [consent, setConsent] = useState(consentNote ?? '')
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<Msg>(null)

    async function send(e: React.FormEvent) {
        e.preventDefault()
        setBusy(true)
        setMsg(null)
        const r = await sendProspectAction(id, { email, consentNote: consent })
        setBusy(false)
        setMsg(r.ok ? { ok: true, text: `Sent to ${email.trim()}. The claim link works until the site expires.` } : { ok: false, text: r.error })
        if (r.ok) router.refresh()
    }

    return (
        <form onSubmit={send} className="flex flex-col gap-3">
            <p className="text-sm" style={{ color: ADMIN.cream }}>
                Emails them the preview and a link to claim it: they set a password and accept the terms, and their account is made with this site already live.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs" style={{ color: ADMIN.muted }}>
                    Owner&apos;s email
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className={input} style={inputStyle} />
                </label>
                <label className="flex flex-col gap-1 text-xs" style={{ color: ADMIN.muted }}>
                    How they agreed
                    <input required value={consent} placeholder="Instagram DM, Dec 9" onChange={e => setConsent(e.target.value)} className={input} style={inputStyle} />
                </label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={busy || !hasPage} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(!sentAt)}>
                    {busy ? 'Sending…' : sentAt ? 'Send again' : 'Send to owner'}
                </button>
                {!hasPage && <span className="text-xs" style={{ color: ADMIN.muted }}>Build the website first.</span>}
                {sentAt && <span className="text-xs" style={{ color: ADMIN.muted }}>Sent {sendCount} {sendCount === 1 ? 'time' : 'times'}, last on {new Date(sentAt).toLocaleDateString()}.</span>}
            </div>
            <Status msg={msg} />
        </form>
    )
}

export function ProspectExpiry({ id, expiresAt, expiredAt }: { id: string; expiresAt: string | null; expiredAt: string | null }) {
    const router = useRouter()
    const [days, setDays] = useState<ExpiryDays | null>(DEFAULT_EXPIRY_DAYS)
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<Msg>(null)
    const [confirmDelete, setConfirmDelete] = useState(false)

    async function run(fn: () => Promise<{ ok: boolean; error?: string }>, done: string) {
        setBusy(true)
        setMsg(null)
        const r = await fn()
        setBusy(false)
        setMsg(r.ok ? { ok: true, text: done } : { ok: false, text: r.error ?? 'Something went wrong.' })
        if (r.ok) router.refresh()
    }

    const deleteOn = expiredAt ? new Date(new Date(expiredAt).getTime() + REVIVE_DAYS * 86_400_000) : null
    return (
        <div className="flex flex-col gap-3">
            <p className="text-sm" style={{ color: ADMIN.cream }}>
                {expiredAt
                    ? <>Expired {new Date(expiredAt).toLocaleDateString()}. The preview and claim links don&apos;t work and its web address is free. Deleted on {deleteOn!.toLocaleDateString()} unless you revive it.</>
                    : expiresAt
                        ? <>{expiryLabel(expiresAt, null)}, on {new Date(expiresAt).toLocaleString()}. Once it&apos;s sent, the owner gets reminders 3 days and 1 day before.</>
                        : 'Never expires.'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
                <ExpiryPicker value={days} onChange={setDays} allowNever={!expiredAt} />
                {expiredAt ? (
                    <button type="button" disabled={busy || !days} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}
                        onClick={() => run(async () => {
                            const r = await reviveProspectAction(id, days!)
                            if (r.ok && r.data.wanted && r.data.urlName !== r.data.wanted) setTimeout(() => setMsg({ ok: true, text: `Revived. ${r.data.wanted} was taken meanwhile, so it's ${r.data.urlName} now.` }), 0)
                            return r
                        }, 'Revived.')}>
                        Revive
                    </button>
                ) : (
                    <button type="button" disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(false)}
                        onClick={() => run(() => setProspectExpiryAction(id, days), days ? `Expires ${days} days from now.` : 'It no longer expires.')}>
                        {expiresAt ? 'Set new expiry' : 'Set expiry'}
                    </button>
                )}
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
                {!expiredAt && (
                    <button type="button" disabled={busy} className="underline disabled:opacity-50" style={{ color: ADMIN.muted }}
                        onClick={() => run(() => expireProspectNowAction(id), 'Taken down. You can revive it for 30 days.')}>
                        Take it down now
                    </button>
                )}
                {confirmDelete ? (
                    <span className="flex gap-2" style={{ color: ADMIN.red }}>
                        Delete this site for good?
                        <button type="button" disabled={busy} className="underline font-semibold" onClick={() => run(async () => {
                            const r = await deleteProspectAction(id)
                            if (r.ok) router.push('/admin/prospects')
                            return r
                        }, 'Deleted.')}>Delete</button>
                        <button type="button" className="underline" style={{ color: ADMIN.muted }} onClick={() => setConfirmDelete(false)}>Cancel</button>
                    </span>
                ) : (
                    <button type="button" className="underline" style={{ color: ADMIN.red }} onClick={() => setConfirmDelete(true)}>Delete for good</button>
                )}
            </div>
            <Status msg={msg} />
        </div>
    )
}

type Kind = AdminPlanChoice['kind']

export function ProspectSettingsForm({ id, editable, suffix, initial }: {
    id: string; editable: boolean; suffix: string
    initial: { urlName: string; timezone: string; plan: AdminPlanChoice; notes: string }
}) {
    const router = useRouter()
    const [urlName, setUrlName] = useState(initial.urlName)
    const [timezone, setTimezone] = useState(initial.timezone)
    const [kind, setKind] = useState<Kind>(initial.plan.kind)
    const [until, setUntil] = useState(initial.plan.kind === 'growth_free' ? initial.plan.until : daysFromNow(DEFAULT_FREE_DAYS))
    const [reason, setReason] = useState(initial.plan.kind === 'lifetime' ? initial.plan.reason : '')
    const [notes, setNotes] = useState(initial.notes)
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<Msg>(null)

    async function save(e: React.FormEvent) {
        e.preventDefault()
        setBusy(true)
        setMsg(null)
        const plan: AdminPlanChoice = kind === 'lifetime' ? { kind, reason } : kind === 'growth_free' ? { kind, until } : { kind }
        const r = await saveProspectSettingsAction(id, { urlName, timezone, plan, notes })
        setBusy(false)
        setMsg(r.ok ? { ok: true, text: 'Saved.' } : { ok: false, text: r.error })
        if (r.ok) router.refresh()
    }

    return (
        <form onSubmit={save} className="flex flex-col gap-3 text-sm">
            <label className="flex flex-col gap-1 text-xs" style={{ color: ADMIN.muted }}>
                Web address
                <input value={urlName} disabled={!editable} onChange={e => setUrlName(slugify(e.target.value))} className={input} style={inputStyle} />
                <span>{urlName || 'name'}{suffix} once they claim it. Held for them until then.</span>
            </label>
            <label className="flex flex-col gap-1 text-xs" style={{ color: ADMIN.muted }}>
                Time zone
                <select value={timezone} onChange={e => setTimezone(e.target.value)} className={input} style={inputStyle}>
                    {!ZONES.some(([z]) => z === timezone) && <option value={timezone}>{timezone}</option>}
                    {ZONES.map(([z, label]) => <option key={z} value={z}>{label}</option>)}
                </select>
            </label>
            <fieldset className="flex flex-col gap-2">
                <legend className="text-xs mb-1" style={{ color: ADMIN.muted }}>Plan when they claim it</legend>
                {([
                    ['growth_free', 'Growth, free until a date'],
                    ['starter', 'Starter'],
                    ['lifetime', 'Lifetime access (creator)'],
                ] as const).map(([k, label]) => (
                    <label key={k} className="flex items-center gap-2 cursor-pointer" style={{ color: ADMIN.cream }}>
                        <input type="radio" name={`plan-${id}`} checked={kind === k} onChange={() => setKind(k)} /> {label}
                    </label>
                ))}
                {kind === 'growth_free' && <input type="date" aria-label="Free until" value={until} onChange={e => setUntil(e.target.value)} className={`${input} max-w-xs`} style={inputStyle} />}
                {kind === 'lifetime' && <input aria-label="Why they get lifetime access" value={reason} placeholder="Content partner, 4 reels" onChange={e => setReason(e.target.value)} className={input} style={inputStyle} />}
                {kind === 'starter' && <span className="text-xs" style={{ color: ADMIN.muted }}>Growth layouts and animations can&apos;t go live on Starter.</span>}
            </fieldset>
            <label className="flex flex-col gap-1 text-xs" style={{ color: ADMIN.muted }}>
                Private notes
                <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} className={input} style={inputStyle} />
            </label>
            <div><button type="submit" disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(false)}>{busy ? 'Saving…' : 'Save'}</button></div>
            <Status msg={msg} />
        </form>
    )
}
