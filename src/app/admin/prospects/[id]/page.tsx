import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getProspect } from '@/features/prospects/server/queries'
import { STATUS_LABEL, previewPath } from '@/features/prospects/model'
import { expiryLabel } from '@/features/claimExpiry/expiry'
import { bookingUrlDisplayParts } from '@/lib/bookingUrl'
import { SITE_URL } from '@/lib/siteUrl'
import { ADMIN, ButtonLink, Card, PageTitle, Pill, fmtDate } from '../../ui'
import { CopyLink, ProspectExpiry, ProspectSettingsForm, SendToOwner } from './controls'

export const dynamic = 'force-dynamic'

export default async function AdminProspectPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const p = await getProspect(id)
    if (!p) notFound()

    const active = p.status === 'draft' || p.status === 'sent'
    const previewUrl = `${SITE_URL}${previewPath(p.code)}`
    const services = p.setup?.services?.length ?? 0
    const { suffix } = bookingUrlDisplayParts()
    const label = active ? expiryLabel(p.expires_at, null) : null

    return (
        <>
            <Link href="/admin/prospects" className="text-xs" style={{ color: ADMIN.muted }}>← Sites before signup</Link>
            <PageTitle>
                <span className="flex flex-wrap items-center gap-3">
                    {p.business_name}
                    <Pill color={p.status === 'claimed' ? ADMIN.green : p.status === 'expired' ? ADMIN.red : p.status === 'sent' ? ADMIN.gold : ADMIN.muted}>{STATUS_LABEL[p.status]}</Pill>
                    {label && <Pill color={ADMIN.muted}>{label}</Pill>}
                </span>
            </PageTitle>

            {p.status === 'claimed' && (
                <p className="text-sm mb-6 rounded-lg px-4 py-3" role="status" style={{ backgroundColor: `${ADMIN.green}14`, color: ADMIN.green }}>
                    Claimed {fmtDate(p.claimed_at)} by {p.owner_email}.{' '}
                    {p.claimed_business_id && <Link href={`/admin/businesses/${p.claimed_business_id}`} className="underline">Open their account</Link>}
                </p>
            )}

            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr] items-start">
                <div className="flex flex-col gap-4 min-w-0">
                    {active && (
                        <Card title="Website">
                            <p className="text-sm" style={{ color: ADMIN.cream }}>
                                {p.page ? 'Built. Edits save as you go.' : 'Not built yet. Open the builder to make it.'}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <ButtonLink href={`/admin/prospects/${p.id}/website`} primary>{p.page ? 'Edit website' : 'Build website'}</ButtonLink>
                                <ButtonLink href={`/admin/prospects/${p.id}/details`}>Edit services, hours &amp; location</ButtonLink>
                            </div>
                            <p className="text-xs" style={{ color: ADMIN.muted }}>{services} {services === 1 ? 'service' : 'services'}.</p>
                        </Card>
                    )}

                    {active && !!p.page && (
                        <Card title="Preview link">
                            <p className="text-sm" style={{ color: ADMIN.cream }}>
                                Share it in a DM before you have their email. It isn&apos;t listed on Google, and it has a bar to claim the site.
                            </p>
                            <CopyLink url={previewUrl} />
                        </Card>
                    )}

                    {active && (
                        <Card title={p.status === 'sent' ? 'Sent to the owner' : 'Send to the owner'}>
                            <SendToOwner id={p.id} email={p.owner_email} consentNote={p.consent_note} sentAt={p.sent_at} sendCount={p.send_count} hasPage={!!p.page} />
                        </Card>
                    )}

                    {p.status !== 'claimed' && (
                        <Card title="Expiry">
                            <ProspectExpiry id={p.id} expiresAt={p.expires_at} expiredAt={p.expired_at} />
                        </Card>
                    )}
                </div>

                <div className="flex flex-col gap-4 min-w-0">
                    <Card title="Settings">
                        <ProspectSettingsForm id={p.id} editable={active} suffix={suffix} initial={{ urlName: p.url_name ?? '', timezone: p.timezone, plan: p.plan, notes: p.admin_notes ?? '' }} />
                    </Card>
                    <Card title="About">
                        <ul className="text-xs flex flex-col gap-1.5" style={{ color: ADMIN.muted }}>
                            <li>Made {fmtDate(p.created_at)} by {p.created_by}</li>
                            {p.consent_note && <li>Consent: {p.consent_note}</li>}
                            {p.sent_at && <li>First sent {fmtDate(p.sent_at)}</li>}
                        </ul>
                    </Card>
                </div>
            </div>
        </>
    )
}
