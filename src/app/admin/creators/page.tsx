import Link from 'next/link'
import { listBusinesses, listCreators } from '@/features/admin/server/queries'
import { AddCreator } from './AddCreator'
import { ADMIN, Card, PageTitle, Pill, fmtDate, money } from '../ui'
import { dollars, GROWTH_MONTHLY_CENTS } from '@/features/billing/plans'

export const dynamic = 'force-dynamic'

/** Invite-only lifetime access. Granted from a business's page (Plan). */
export default async function AdminCreatorsPage() {
    const [creators, businesses] = await Promise.all([listCreators(), listBusinesses()])
    const volume = creators.reduce((s, c) => s + c.volume30dCents, 0)
    return (
        <>
            <PageTitle>Creators</PageTitle>
            <p className="text-sm mb-6 max-w-2xl" style={{ color: ADMIN.muted }}>
                Invite-only lifetime access for people who make content with AfroAllure. They get Growth and every future feature for free,
                and pay only card processing and the instant payout fee. Add an existing account below, or give it to a new one when you create it.
            </p>
            <div className="flex flex-wrap gap-3 mb-6">
                <Card className="flex-1 min-w-[180px]"><p className="text-xs" style={{ color: ADMIN.muted }}>Creators</p><p style={{ fontFamily: ADMIN.serif, fontSize: 28, color: ADMIN.gold }}>{creators.length}</p></Card>
                <Card className="flex-1 min-w-[180px]"><p className="text-xs" style={{ color: ADMIN.muted }}>Their booking volume, last 30 days</p><p style={{ fontFamily: ADMIN.serif, fontSize: 28, color: ADMIN.green }}>{money(volume)}</p></Card>
                <Card className="flex-1 min-w-[180px]"><p className="text-xs" style={{ color: ADMIN.muted }}>Subscription value given, per month</p><p style={{ fontFamily: ADMIN.serif, fontSize: 28, color: ADMIN.cream }}>{dollars(GROWTH_MONTHLY_CENTS * creators.length)}</p></Card>
            </div>
            <div className="mb-6"><AddCreator businesses={businesses} /></div>
            <div className="rounded-xl overflow-x-auto" style={{ border: `1px solid ${ADMIN.border}` }}>
                <table className="w-full text-sm" style={{ borderCollapse: 'collapse', minWidth: 640 }}>
                    <thead>
                        <tr style={{ backgroundColor: ADMIN.field }}>
                            {['Creator', 'Why', 'Since', 'Volume, 30 days', 'Stripe'].map(h => (
                                <th key={h} className="text-left px-3 py-2 text-xs font-semibold uppercase tracking-wider" style={{ color: ADMIN.muted }}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {creators.map(c => (
                            <tr key={c.business_id} style={{ borderTop: `1px solid ${ADMIN.border}` }}>
                                <td className="px-3 py-2.5">
                                    <Link href={`/admin/businesses/${c.business_id}`} className="hover:underline" style={{ color: ADMIN.cream }}>{c.business_name}</Link>
                                    <div className="text-xs" style={{ color: ADMIN.muted }}>{c.email}</div>
                                </td>
                                <td className="px-3 py-2.5" style={{ color: ADMIN.cream }}>{c.lifetime_reason ?? '—'}</td>
                                <td className="px-3 py-2.5 text-xs" style={{ color: ADMIN.muted }}>{fmtDate(c.lifetime_granted_at)}</td>
                                <td className="px-3 py-2.5" style={{ color: ADMIN.cream, fontVariantNumeric: 'tabular-nums' }}>{money(c.volume30dCents)}</td>
                                <td className="px-3 py-2.5">{c.completed_stripe_onboarding ? <Pill color={ADMIN.green}>Connected</Pill> : <Pill color={ADMIN.muted}>Not yet</Pill>}</td>
                            </tr>
                        ))}
                        {creators.length === 0 && (
                            <tr><td colSpan={5} className="px-3 py-6 text-center text-sm" style={{ color: ADMIN.muted }}>No creators yet.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </>
    )
}
