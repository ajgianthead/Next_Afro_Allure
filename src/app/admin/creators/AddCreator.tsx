'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { setPlanAction } from '@/features/admin/server/actions'
import type { AdminBusinessRow } from '@/features/admin/server/queries'
import { ADMIN, Card, buttonStyle, inputStyle, planPill, Pill } from '../ui'

/** Gives an existing account lifetime access: find it, add a reason, confirm. */
export function AddCreator({ businesses }: { businesses: AdminBusinessRow[] }) {
    const router = useRouter()
    const [query, setQuery] = useState('')
    const [picked, setPicked] = useState<AdminBusinessRow | null>(null)
    const [reason, setReason] = useState('')
    const [busy, setBusy] = useState(false)
    const [needsCancel, setNeedsCancel] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

    const matches = useMemo(() => {
        const q = query.trim().toLowerCase()
        if (!q) return []
        return businesses
            .filter(b => b.subscription_status !== 'lifetime')
            .filter(b => b.business_name?.toLowerCase().includes(q) || b.email?.toLowerCase().includes(q) || b.url_name?.toLowerCase().includes(q))
            .slice(0, 6)
    }, [businesses, query])

    async function grant(cancelSubscription = false) {
        if (!picked) return
        setBusy(true)
        setMsg(null)
        const res = await setPlanAction(picked.business_id, { kind: 'lifetime', reason }, cancelSubscription)
        setBusy(false)
        if (!res.ok) {
            setNeedsCancel(res.code === 'has_subscription')
            setMsg({ ok: false, text: res.error })
            return
        }
        setMsg({ ok: true, text: `${picked.business_name} is now a creator.` })
        setPicked(null)
        setQuery('')
        setReason('')
        setNeedsCancel(false)
        router.refresh()
    }

    return (
        <Card title="Add a creator">
            {!picked ? (
                <div className="flex flex-col gap-2">
                    <label htmlFor="creator-search" className="text-xs" style={{ color: ADMIN.muted }}>Find an existing account</label>
                    <input id="creator-search" type="search" value={query} onChange={e => { setQuery(e.target.value); setMsg(null) }}
                        placeholder="Business name, email or booking link" className="rounded-lg px-3 py-2 text-sm outline-none max-w-md" style={inputStyle} />
                    {matches.length > 0 && (
                        <ul className="flex flex-col max-w-md rounded-lg overflow-hidden" style={{ border: `1px solid ${ADMIN.border}` }}>
                            {matches.map(b => {
                                const plan = planPill(b.subscription_status)
                                return (
                                    <li key={b.business_id}>
                                        <button type="button" onClick={() => setPicked(b)} className="w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-3 hover:brightness-125"
                                            style={{ backgroundColor: ADMIN.field, borderBottom: `1px solid ${ADMIN.border}` }}>
                                            <span className="min-w-0">
                                                <span style={{ color: ADMIN.cream }}>{b.business_name}</span>
                                                <span className="block text-xs truncate" style={{ color: ADMIN.muted }}>{b.email}</span>
                                            </span>
                                            <Pill color={plan.color}>{plan.label}</Pill>
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                    {query.trim() && matches.length === 0 && <p className="text-xs" style={{ color: ADMIN.muted }}>No accounts match. New stylists: use New business.</p>}
                </div>
            ) : (
                <div className="flex flex-col gap-3 max-w-md">
                    <p className="text-sm" style={{ color: ADMIN.cream }}>
                        {picked.business_name} <span style={{ color: ADMIN.muted }}>· {picked.email}</span>{' '}
                        <button type="button" onClick={() => { setPicked(null); setNeedsCancel(false); setMsg(null) }} className="text-xs underline" style={{ color: ADMIN.muted }}>Change</button>
                    </p>
                    <div className="flex flex-col gap-1">
                        <label htmlFor="creator-reason" className="text-xs" style={{ color: ADMIN.muted }}>Why they get lifetime access</label>
                        <input id="creator-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="Content partner, 4 reels"
                            className="rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} />
                    </div>
                    <p className="text-xs" style={{ color: ADMIN.muted }}>Growth and every future feature, SMS included, free for good. They pay only card processing and the instant payout fee. Nothing is emailed to them.</p>
                    <div className="flex flex-wrap gap-2">
                        {needsCancel ? (
                            <>
                                <button type="button" onClick={() => grant(true)} disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                                    {busy ? 'Saving…' : 'Cancel their subscription and make them a creator'}
                                </button>
                                <button type="button" onClick={() => { setNeedsCancel(false); setMsg(null) }} className="text-sm px-3.5 py-2 rounded-lg" style={buttonStyle()}>Not now</button>
                            </>
                        ) : (
                            <button type="button" onClick={() => grant()} disabled={busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                                {busy ? 'Saving…' : 'Make them a creator'}
                            </button>
                        )}
                    </div>
                </div>
            )}
            {msg && <p className="text-xs" role="status" style={{ color: msg.ok ? ADMIN.green : needsCancel ? ADMIN.gold : ADMIN.red }}>{msg.text}</p>}
        </Card>
    )
}
