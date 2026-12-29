'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import type { AdminBusinessRow } from '@/features/admin/server/queries'
import { ADMIN, Pill, fmtDate, handoverPill, inputStyle, planPill } from '../ui'
import { expiryLabel } from '@/features/claimExpiry/expiry'

type FilterKey = 'all' | 'mine' | 'unclaimed' | 'creators' | 'growth' | 'starter' | 'no_stripe' | 'active' | 'quiet' | 'never'

const DAY = 86_400_000
const signedInWithin = (b: AdminBusinessRow, days: number) => !!b.last_sign_in_at && Date.now() - new Date(b.last_sign_in_at).getTime() <= days * DAY

/** "2 hours ago", "3 days ago", "Never". */
export function ago(iso: string | null): string {
    if (!iso) return 'Never'
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
    if (mins < 2) return 'Just now'
    if (mins < 60) return `${mins} min ago`
    const hours = Math.round(mins / 60)
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
    const days = Math.round(hours / 24)
    if (days < 45) return `${days} day${days === 1 ? '' : 's'} ago`
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const FILTERS: { key: FilterKey; label: string; test: (b: AdminBusinessRow) => boolean }[] = [
    { key: 'all', label: 'All', test: () => true },
    { key: 'mine', label: 'Set up by you', test: b => b.account_source === 'admin' },
    { key: 'unclaimed', label: 'Not claimed yet', test: b => b.account_source === 'admin' && !b.claimed_at },
    { key: 'creators', label: 'Creators', test: b => b.subscription_status === 'lifetime' },
    { key: 'growth', label: 'Growth', test: b => b.plan_type === 'GROWTH' },
    { key: 'starter', label: 'Starter', test: b => b.plan_type !== 'GROWTH' },
    { key: 'no_stripe', label: 'Stripe not connected', test: b => !b.completed_stripe_onboarding },
    { key: 'active', label: 'Signed in this week', test: b => signedInWithin(b, 7) },
    { key: 'quiet', label: 'No sign-in for 30 days', test: b => !!b.last_sign_in_at && !signedInWithin(b, 30) },
    { key: 'never', label: 'Never signed in', test: b => !b.last_sign_in_at },
]

const SOURCE: Record<string, string> = { self: 'Signed up', dm_ad: 'Ad funnel', admin: 'Set up by you' }

export function BusinessesTable({ businesses }: { businesses: AdminBusinessRow[] }) {
    const [search, setSearch] = useState('')
    const [filter, setFilter] = useState<FilterKey>('all')
    const [sort, setSort] = useState<'joined' | 'signin'>('joined')

    const rows = useMemo(() => {
        const q = search.trim().toLowerCase()
        const test = FILTERS.find(f => f.key === filter)!.test
        return businesses.filter(b => test(b) && (!q
            || b.business_name?.toLowerCase().includes(q)
            || b.email?.toLowerCase().includes(q)
            || b.url_name?.toLowerCase().includes(q)))
            .sort((a, b) => sort === 'signin'
                ? (b.last_sign_in_at ?? '').localeCompare(a.last_sign_in_at ?? '')
                : (b.created_at ?? '').localeCompare(a.created_at ?? ''))
    }, [businesses, search, filter, sort])

    return (
        <div className="flex flex-col gap-4">
            <label htmlFor="biz-search" className="sr-only">Search businesses</label>
            <input id="biz-search" type="search" placeholder="Search by name, email or booking link…" value={search}
                onChange={e => setSearch(e.target.value)} className="rounded-lg px-3 py-2 text-sm outline-none max-w-md" style={inputStyle} />
            <div className="flex flex-wrap items-center gap-1.5">
                <label className="mr-2 flex items-center gap-2 text-xs" style={{ color: ADMIN.muted }}>
                    Sort
                    <select value={sort} onChange={e => setSort(e.target.value as 'joined' | 'signin')} className="rounded-lg px-2 py-1.5 text-xs" style={inputStyle}>
                        <option value="joined">Newest first</option>
                        <option value="signin">Last signed in</option>
                    </select>
                </label>
                {FILTERS.map(f => {
                    const count = businesses.filter(f.test).length
                    return (
                        <button key={f.key} type="button" onClick={() => setFilter(f.key)} className="text-xs px-3 py-1.5 rounded-full"
                            style={filter === f.key ? { backgroundColor: ADMIN.red, color: '#fff' } : { backgroundColor: ADMIN.field, color: ADMIN.muted, border: `1px solid ${ADMIN.border}` }}>
                            {f.label} · {count}
                        </button>
                    )
                })}
            </div>
            <div className="rounded-xl overflow-x-auto" style={{ border: `1px solid ${ADMIN.border}` }}>
                <table className="w-full text-sm" style={{ borderCollapse: 'collapse', minWidth: 760 }}>
                    <thead>
                        <tr style={{ backgroundColor: ADMIN.field }}>
                            {['Business', 'Plan', 'Source', 'Hand-over', 'Stripe', 'Site', 'Last sign-in', 'Joined'].map(h => (
                                <th key={h} className="text-left px-3 py-2 text-xs font-semibold uppercase tracking-wider" style={{ color: ADMIN.muted }}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(b => {
                            const plan = planPill(b.subscription_status)
                            const handover = handoverPill(b)
                            return (
                                <tr key={b.business_id} style={{ borderTop: `1px solid ${ADMIN.border}` }}>
                                    <td className="px-3 py-2.5">
                                        <Link href={`/admin/businesses/${b.business_id}`} className="hover:underline" style={{ color: ADMIN.cream }}>{b.business_name ?? 'Unnamed'}</Link>
                                        <div className="text-xs" style={{ color: ADMIN.muted }}>{b.email}</div>
                                    </td>
                                    <td className="px-3 py-2.5"><Pill color={plan.color}>{plan.label}</Pill></td>
                                    <td className="px-3 py-2.5 text-xs" style={{ color: ADMIN.muted }}>{SOURCE[b.account_source ?? 'self'] ?? b.account_source}</td>
                                    <td className="px-3 py-2.5">
                                        {handover ? <Pill color={handover.color}>{handover.label}</Pill> : <span style={{ color: ADMIN.muted }}>—</span>}
                                        {!b.claimed_at && !b.claim_expired_at && b.claim_expires_at && <div className="text-xs mt-1" style={{ color: ADMIN.muted }}>{expiryLabel(b.claim_expires_at, null)}</div>}
                                    </td>
                                    <td className="px-3 py-2.5">{b.completed_stripe_onboarding ? <Pill color={ADMIN.green}>Connected</Pill> : <Pill color={ADMIN.muted}>Not yet</Pill>}</td>
                                    <td className="px-3 py-2.5">{b.published_site ? <Pill color={ADMIN.green}>Live</Pill> : <Pill color={ADMIN.muted}>None</Pill>}</td>
                                    <td className="px-3 py-2.5 text-xs whitespace-nowrap" style={{ color: b.last_sign_in_at ? ADMIN.cream : ADMIN.muted }} title={b.last_sign_in_at ? new Date(b.last_sign_in_at).toLocaleString() : undefined}>{ago(b.last_sign_in_at)}</td>
                                    <td className="px-3 py-2.5 text-xs" style={{ color: ADMIN.muted }}>{fmtDate(b.created_at)}</td>
                                </tr>
                            )
                        })}
                        {rows.length === 0 && (
                            <tr><td colSpan={8} className="px-3 py-6 text-center text-sm" style={{ color: ADMIN.muted }}>No businesses match.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
