import Link from 'next/link'
import { allReleases } from '@/features/updates/server/queries'
import { ADMIN, ButtonLink, Card, fmtDate, PageTitle, Pill } from '../ui'

export const dynamic = 'force-dynamic'

export default async function AdminUpdatesPage() {
    const releases = await allReleases()
    const liveId = releases?.find(r => r.publishedAt)?.id
    return (
        <>
            <PageTitle action={releases && <ButtonLink href="/admin/updates/new" primary>Write an update</ButtonLink>}>What’s new</PageTitle>
            <p className="text-sm mb-5 max-w-xl" style={{ color: ADMIN.muted }}>
                Each business sees the newest published update once, the next time they open their dashboard. They can open it again from Help &amp; Tours.
            </p>
            {!releases ? (
                <Card><p className="text-sm">This database needs the <code>20270108000000_product_updates.sql</code> migration before you can write updates. Until then businesses see the built-in January 2027 update.</p></Card>
            ) : releases.length === 0 ? (
                <Card><p className="text-sm" style={{ color: ADMIN.muted }}>No updates yet.</p></Card>
            ) : (
                <ul className="flex flex-col rounded-xl overflow-hidden" style={{ backgroundColor: ADMIN.card, border: `1px solid ${ADMIN.border}` }}>
                    {releases.map(r => (
                        <li key={r.id} style={{ borderBottom: `1px solid ${ADMIN.border}` }} className="last:!border-b-0">
                            <Link href={`/admin/updates/${r.id}`} className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[#F7F4EF]">
                                <span className="min-w-0">
                                    <span className="block text-sm font-medium truncate">{r.title}</span>
                                    <span className="block text-xs mt-0.5" style={{ color: ADMIN.muted }}>{r.publishedAt ? `Published ${fmtDate(r.publishedAt)}` : 'Not published'}</span>
                                </span>
                                {r.id === liveId ? <Pill color={ADMIN.green}>Showing now</Pill> : r.publishedAt ? <Pill color={ADMIN.muted}>Earlier</Pill> : <Pill color={ADMIN.gold}>Draft</Pill>}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </>
    )
}
