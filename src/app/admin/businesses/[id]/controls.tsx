'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteUnclaimedAccountAction, expireAccountNowAction, reviveAccountAction, saveAdminNotesAction, sendInviteAction, setClaimExpiryAction, setPlanAction } from '@/features/admin/server/actions'
import { DEFAULT_EXPIRY_DAYS, expiryLabel, REVIVE_DAYS, type ExpiryDays } from '@/features/claimExpiry/expiry'
import { ExpiryPicker } from '../ExpiryPicker'
import { previewLinkAction } from '@/features/admin/server/preview'
import { CopyLink } from '../../prospects/[id]/controls'
import { DEFAULT_FREE_DAYS, daysFromNow, type AdminPlanChoice } from '@/features/admin/plans'
import { ADMIN, buttonStyle, inputStyle } from '../../ui'

export function InviteButton({ businessId, invitedAt, inviteCount }: { businessId: string; invitedAt: string | null; inviteCount: number }) {
    const router = useRouter()
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
    async function send() {
        setBusy(true)
        setMsg(null)
        const res = await sendInviteAction(businessId)
        setBusy(false)
        setMsg(res.ok ? { ok: true, text: 'Invite sent. The link works for 24 hours.' } : { ok: false, text: res.error })
        if (res.ok) router.refresh()
    }
    return (
        <div className="flex flex-col gap-2">
            <div>
                <button type="button" onClick={send} disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(!invitedAt)}>
                    {busy ? 'Sending…' : invitedAt ? 'Resend invite' : 'Send invite'}
                </button>
            </div>
            {invitedAt && <p className="text-xs" style={{ color: ADMIN.muted }}>Sent {inviteCount} {inviteCount === 1 ? 'time' : 'times'}, last on {new Date(invitedAt).toLocaleString()}.</p>}
            {msg && <p className="text-xs" role="status" style={{ color: msg.ok ? ADMIN.green : ADMIN.red }}>{msg.text}</p>}
        </div>
    )
}

type Kind = AdminPlanChoice['kind']

export function PlanControl({ businessId, current }: { businessId: string; current: Kind | 'paying' }) {
    const router = useRouter()
    const [kind, setKind] = useState<Kind>(current === 'paying' ? 'lifetime' : current)
    const [until, setUntil] = useState(daysFromNow(DEFAULT_FREE_DAYS))
    const [reason, setReason] = useState('')
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
    const [needsCancel, setNeedsCancel] = useState(false)

    async function apply(cancelSubscription = false) {
        setBusy(true)
        setMsg(null)
        const choice: AdminPlanChoice = kind === 'lifetime' ? { kind, reason } : kind === 'growth_free' ? { kind, until } : { kind }
        const res = await setPlanAction(businessId, choice, cancelSubscription)
        setBusy(false)
        if (!res.ok) {
            setNeedsCancel(res.code === 'has_subscription')
            setMsg({ ok: false, text: res.error })
            return
        }
        setNeedsCancel(false)
        setMsg({ ok: true, text: 'Plan saved.' })
        router.refresh()
    }

    return (
        <div className="flex flex-col gap-3 text-sm">
            <div className="flex flex-wrap gap-1.5">
                {([['growth_free', 'Growth, free until'], ['lifetime', 'Lifetime access'], ['starter', 'Starter']] as const).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => { setKind(k); setMsg(null); setNeedsCancel(false) }} className="text-xs px-3 py-1.5 rounded-full"
                        style={kind === k ? { backgroundColor: ADMIN.cream, color: ADMIN.bg } : { backgroundColor: ADMIN.field, color: ADMIN.muted, border: `1px solid ${ADMIN.border}` }}>
                        {label}
                    </button>
                ))}
            </div>
            {kind === 'growth_free' && (
                <div className="flex flex-col gap-1">
                    <label htmlFor="plan-until" className="text-xs" style={{ color: ADMIN.muted }}>Free until</label>
                    <input id="plan-until" type="date" value={until} onChange={e => setUntil(e.target.value)} className="rounded-lg px-3 py-2 text-sm outline-none max-w-xs" style={inputStyle} />
                </div>
            )}
            {kind === 'lifetime' && (
                <div className="flex flex-col gap-1">
                    <label htmlFor="plan-reason" className="text-xs" style={{ color: ADMIN.muted }}>Why they get lifetime access</label>
                    <input id="plan-reason" value={reason} placeholder="Content partner, 4 reels" onChange={e => setReason(e.target.value)} className="rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} />
                    <p className="text-xs" style={{ color: ADMIN.muted }}>Growth and every future feature, SMS included. They pay only card processing and the instant payout fee.</p>
                </div>
            )}
            {kind === 'starter' && <p className="text-xs" style={{ color: ADMIN.muted }}>Growth features, SMS and wallet payments switch off.</p>}
            <div className="flex flex-wrap gap-2">
                {needsCancel ? (
                    <>
                        <button type="button" onClick={() => apply(true)} disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                            {busy ? 'Saving…' : 'Cancel their subscription and give lifetime access'}
                        </button>
                        <button type="button" onClick={() => { setNeedsCancel(false); setMsg(null) }} className="text-sm px-3.5 py-2 rounded-lg" style={buttonStyle()}>Keep it as is</button>
                    </>
                ) : (
                    <button type="button" onClick={() => apply()} disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                        {busy ? 'Saving…' : 'Save plan'}
                    </button>
                )}
            </div>
            {msg && <p className="text-xs" role="status" style={{ color: msg.ok ? ADMIN.green : needsCancel ? ADMIN.gold : ADMIN.red }}>{msg.text}</p>}
        </div>
    )
}

export function NotesEditor({ businessId, initial }: { businessId: string; initial: string }) {
    const [notes, setNotes] = useState(initial)
    const [state, setState] = useState<'idle' | 'saving' | 'saved' | string>('idle')
    async function save() {
        setState('saving')
        const res = await saveAdminNotesAction(businessId, notes)
        setState(res.ok ? 'saved' : res.error)
    }
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor="admin-notes" className="sr-only">Private notes</label>
            <textarea id="admin-notes" rows={5} value={notes} onChange={e => { setNotes(e.target.value); setState('idle') }}
                placeholder="Only you see these. Content agreed, links, follow-ups…" className="rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} />
            <div className="flex items-center gap-3">
                <button type="button" onClick={save} disabled={state === 'saving'} className="text-sm px-3.5 py-2 rounded-lg disabled:opacity-50" style={buttonStyle()}>
                    {state === 'saving' ? 'Saving…' : 'Save notes'}
                </button>
                {state === 'saved' && <span className="text-xs" style={{ color: ADMIN.green }}>Saved</span>}
                {state !== 'idle' && state !== 'saving' && state !== 'saved' && <span className="text-xs" style={{ color: ADMIN.red }}>{state}</span>}
            </div>
        </div>
    )
}

/** Countdown, extend, take down now, revive and delete for an unclaimed account. */
export function ExpiryControl({ businessId, expiresAt, expiredAt }: { businessId: string; expiresAt: string | null; expiredAt: string | null }) {
    const router = useRouter()
    const [days, setDays] = useState<ExpiryDays | null>(DEFAULT_EXPIRY_DAYS)
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
    const [confirmDelete, setConfirmDelete] = useState(false)

    async function run(fn: () => Promise<{ ok: boolean; error?: string }>, done: string) {
        setBusy(true)
        setMsg(null)
        const res = await fn()
        setBusy(false)
        setMsg(res.ok ? { ok: true, text: done } : { ok: false, text: res.error ?? 'Something went wrong.' })
        if (res.ok) router.refresh()
    }

    const label = expiryLabel(expiresAt, expiredAt)
    const deleteOn = expiredAt ? new Date(new Date(expiredAt).getTime() + REVIVE_DAYS * 86_400_000) : null
    return (
        <div className="flex flex-col gap-3">
            <p className="text-sm" style={{ color: ADMIN.cream }}>
                {expiredAt
                    ? <>Expired {new Date(expiredAt).toLocaleDateString()}. The site is down and they can&apos;t sign in. Deleted for good on {deleteOn!.toLocaleDateString()} unless you revive it.</>
                    : expiresAt
                        ? <>{label}, on {new Date(expiresAt).toLocaleString()}. Reminders go out 3 days and 1 day before.</>
                        : 'Never expires.'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
                <ExpiryPicker value={days} onChange={setDays} allowNever={!expiredAt} />
                {expiredAt ? (
                    <button type="button" disabled={busy || !days} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}
                        onClick={() => run(async () => {
                            const r = await reviveAccountAction(businessId, days!)
                            if (r.ok && !r.data.gotOldName) setTimeout(() => setMsg({ ok: true, text: `Revived. Their old web address was taken, so it's ${r.data.urlName} for now; change it in their settings.` }), 0)
                            return r
                        }, 'Revived. The site is back up and the reminders start over.')}>
                        Revive
                    </button>
                ) : (
                    <button type="button" disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(false)}
                        onClick={() => run(() => setClaimExpiryAction(businessId, days), days ? `Expires ${days} days from now.` : 'It no longer expires.')}>
                        {expiresAt ? 'Set new expiry' : 'Set expiry'}
                    </button>
                )}
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
                {!expiredAt && (
                    <button type="button" disabled={busy} className="underline disabled:opacity-50" style={{ color: ADMIN.muted }}
                        onClick={() => run(() => expireAccountNowAction(businessId), 'Taken down. You can revive it for 30 days.')}>
                        Take it down now
                    </button>
                )}
                {confirmDelete ? (
                    <span className="flex gap-2" style={{ color: ADMIN.red }}>
                        Delete the account and everything in it?
                        <button type="button" disabled={busy} className="underline font-semibold" onClick={() => run(async () => {
                            const r = await deleteUnclaimedAccountAction(businessId)
                            if (r.ok) router.push('/admin/businesses')
                            return r
                        }, 'Deleted.')}>Delete</button>
                        <button type="button" className="underline" style={{ color: ADMIN.muted }} onClick={() => setConfirmDelete(false)}>Cancel</button>
                    </span>
                ) : (
                    <button type="button" className="underline" style={{ color: ADMIN.red }} onClick={() => setConfirmDelete(true)}>Delete for good</button>
                )}
            </div>
            {msg && <p className="text-xs" role="status" style={{ color: msg.ok ? ADMIN.green : ADMIN.red }}>{msg.text}</p>}
        </div>
    )
}

/** A link to this business's website draft, to send them before it's published. */
export function PreviewLinkControl({ businessId }: { businessId: string }) {
    const [url, setUrl] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<string | null>(null)
    async function get() {
        setBusy(true)
        setMsg(null)
        const r = await previewLinkAction({ kind: 'business', id: businessId })
        setBusy(false)
        if (r.ok) setUrl(r.data.url); else setMsg(r.error)
    }
    if (url) return <CopyLink url={url} />
    return (
        <div className="flex flex-col gap-2">
            <div><button type="button" onClick={get} disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(false)}>{busy ? 'Making the link…' : 'Get preview link'}</button></div>
            {msg && <p className="text-xs" role="alert" style={{ color: ADMIN.red }}>{msg}</p>}
        </div>
    )
}
