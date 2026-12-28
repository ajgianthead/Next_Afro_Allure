import Link from 'next/link'
import { listProspects } from '@/features/prospects/server/queries'
import { STATUS_LABEL, previewPath, type ProspectStatus } from '@/features/prospects/model'
import { expiryLabel } from '@/features/claimExpiry/expiry'
import { ADMIN, ButtonLink, PageTitle, Pill, fmtDate } from '../ui'

export const dynamic = 'force-dynamic'

const STATUS_COLOR: Record<ProspectStatus, string> = {
    draft: ADMIN.muted,
    sent: ADMIN.gold,
    claimed: ADMIN.green,
    expired: ADMIN.red,
}

/** Websites built before the owner has an account. */
export default async function AdminProspectsPage() {
    const prospects = await listProspects()
    return (
        <>
            <PageTitle action={<ButtonLink href="/admin/prospects/new" primary>New site</ButtonLink>}>Sites before signup</PageTitle>
            <p className="text-sm mb-5 max-w-2xl" style={{ color: ADMIN.muted }}>
                Build a stylist&apos;s website before they have an account. Share the preview link, then send the claim link to their email.
                Their account is made when they claim it. Unclaimed sites come down when they expire.
            </p>
            <div className="rounded-xl overflow-x-auto" style={{ backgroundColor: ADMIN.card, border: `1px solid ${ADMIN.border}` }}>
                <table className="w-full text-sm min-w-[720px]">
                    <thead>
                        <tr>
                            {['Business', 'Status', 'Expiry', 'Owner email', 'Preview', 'Made'].map(h => (
                                <th key={h} className="text-left px-3 py-2 text-xs font-semibold uppercase tracking-wider" style={{ color: ADMIN.muted }}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {prospects.map(p => (
                            <tr key={p.id} style={{ borderTop: `1px solid ${ADMIN.border}` }}>
                                <td className="px-3 py-2.5">
                                    <Link href={`/admin/prospects/${p.id}`} className="hover:underline" style={{ color: ADMIN.cream }}>{p.business_name}</Link>
                                    {p.url_name && <div className="text-xs" style={{ color: ADMIN.muted }}>{p.url_name}</div>}
                                </td>
                                <td className="px-3 py-2.5"><Pill color={STATUS_COLOR[p.status]}>{STATUS_LABEL[p.status]}</Pill></td>
                                <td className="px-3 py-2.5 text-xs" style={{ color: ADMIN.muted }}>
                                    {p.status === 'claimed' ? '—' : expiryLabel(p.expires_at, p.expired_at) ?? 'Never'}
                                </td>
                                <td className="px-3 py-2.5 text-xs" style={{ color: ADMIN.muted }}>{p.owner_email ?? '—'}</td>
                                <td className="px-3 py-2.5 text-xs">
                                    {(p.status === 'draft' || p.status === 'sent') && p.page
                                        ? <a href={previewPath(p.code)} target="_blank" rel="noreferrer" className="underline" style={{ color: ADMIN.cream }}>Open</a>
                                        : <span style={{ color: ADMIN.muted }}>—</span>}
                                </td>
                                <td className="px-3 py-2.5 text-xs" style={{ color: ADMIN.muted }}>{fmtDate(p.created_at)}</td>
                            </tr>
                        ))}
                        {prospects.length === 0 && (
                            <tr><td colSpan={6} className="px-3 py-6 text-center text-sm" style={{ color: ADMIN.muted }}>No sites yet. Make one with New site.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </>
    )
}
