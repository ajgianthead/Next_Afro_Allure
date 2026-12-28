import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getBusinessDetail } from '@/features/admin/server/queries'
import { describePlan } from '@/features/admin/plans'
import { bookingUrl } from '@/lib/bookingUrl'
import { ADMIN, Card, PageTitle, Pill, fmtDate, handoverPill, money, planPill } from '../../ui'
import { ExpiryControl, InviteButton, NotesEditor, PlanControl, PreviewLinkControl } from './controls'
import { expiryLabel } from '@/features/claimExpiry/expiry'
import { AdminSetup } from './AdminSetup'
import { SiteControls } from './SiteControls'

export const dynamic = 'force-dynamic'

const ACTIONS: Record<string, string> = {
    created_account: 'Created the account',
    sent_invite: 'Sent the invite',
    set_plan: 'Changed the plan',
    setup_services: 'Set up services',
    setup_hours: 'Set up hours',
    setup_policies: 'Set up booking rules',
    setup_location: 'Set up the location',
    setup_deposit: 'Set the deposit',
    sent_site_review: 'Sent the site to review',
    published_site: 'Published their site',
    set_expiry: 'Changed the expiry',
    revived_account: 'Revived the account',
    expired_account: 'Took the account down',
    sent_site_preview: 'Sent a website preview',
}

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
    return (
        <li className="flex items-start gap-2 text-sm">
            <span aria-hidden className="mt-0.5 grid place-items-center rounded-full shrink-0 text-[10px]"
                style={{ width: 16, height: 16, backgroundColor: done ? `${ADMIN.green}22` : ADMIN.field, color: done ? ADMIN.green : ADMIN.muted }}>
                {done ? '✓' : '·'}
            </span>
            <span style={{ color: done ? ADMIN.cream : ADMIN.muted }}>{children}</span>
        </li>
    )
}

export default async function AdminBusinessPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
    const { id } = await params
    const { created } = await searchParams
    const detail = await getBusinessDetail(id)
    if (!detail) notFound()
    const { biz } = detail

    const plan = planPill(biz.subscription_status)
    const handover = handoverPill(biz)
    const isAdminCreated = biz.account_source === 'admin'
    const paying = ['active', 'trialing', 'past_due'].includes(biz.subscription_status ?? '')
    const currentPlan = paying ? 'paying' : biz.subscription_status === 'lifetime' ? 'lifetime' : biz.subscription_status === 'complimentary' ? 'growth_free' : 'starter'
    const site = bookingUrl(biz.url_name ?? '')
    const tours = (biz.tours_completed ?? {}) as Record<string, boolean>

    return (
        <>
            <Link href="/admin/businesses" className="text-xs" style={{ color: ADMIN.muted }}>← Businesses</Link>
            <PageTitle>
                <span className="flex flex-wrap items-center gap-3">
                    {biz.business_name}
                    <Pill color={plan.color}>{plan.label}</Pill>
                    {handover && <Pill color={handover.color}>{handover.label}</Pill>}
                    {isAdminCreated && !biz.claimed_at && !biz.claim_expired_at && biz.claim_expires_at && (
                        <Pill color={ADMIN.muted}>{expiryLabel(biz.claim_expires_at, null)}</Pill>
                    )}
                </span>
            </PageTitle>
            {created && (
                <p className="text-sm mb-6 rounded-lg px-4 py-3" role="status" style={{ backgroundColor: `${ADMIN.green}14`, color: ADMIN.green }}>
                    Account created. Nothing has been emailed yet. Send the invite when you&apos;re ready.
                </p>
            )}

            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr] items-start">
                <div className="flex flex-col gap-4 min-w-0">
                    <Card title="Setup">
                        <ul className="flex flex-col gap-2">
                            <Step done>{isAdminCreated ? `Account created by you on ${fmtDate(biz.created_at)}` : `Signed up ${fmtDate(biz.created_at)}`}</Step>
                            <Step done={detail.serviceCount > 0}>{detail.serviceCount > 0 ? `${detail.serviceCount} services` : 'Services not set up (only the example service)'}</Step>
                            <Step done={!!biz.published_site}>{biz.published_site ? 'Website published' : 'No website published'}</Step>
                            {isAdminCreated && <Step done={!!biz.invited_at}>{biz.invited_at ? `Invite sent ${fmtDate(biz.invited_at)}` : 'Invite not sent'}</Step>}
                            <Step done={!!biz.tos_accepted_at}>{biz.tos_accepted_at ? `Owner accepted the terms ${fmtDate(biz.tos_accepted_at)}` : 'Owner hasn\'t accepted the terms yet'}</Step>
                            <Step done={!!biz.completed_stripe_onboarding}>{biz.completed_stripe_onboarding ? 'Stripe connected' : 'Stripe not connected (the owner does this)'}</Step>
                            <Step done={detail.completed30d > 0}>{detail.completed30d > 0 ? `${detail.completed30d} completed appointments in the last 30 days` : 'No completed appointments in the last 30 days'}</Step>
                        </ul>
                    </Card>

                    <Card title="Set up their business">
                        <p className="text-sm" style={{ color: ADMIN.muted }}>
                            The same screens the owner sees in their setup checklist. Steps you save here are checked off for them, so after setting a password they only need to connect Stripe.
                        </p>
                        <AdminSetup businessId={biz.business_id} done={{
                            services: !!tours.welcome_services, hours: !!tours.welcome_hours, policies: !!tours.welcome_policies, location: !!tours.welcome_location,
                        }} />
                    </Card>

                    <Card title="Booking site">
                        <SiteControls businessId={biz.business_id} hasDraft={detail.website.hasDraft} unpublishedChanges={detail.website.unpublishedChanges}
                            publishedAt={detail.website.publishedAt} unclaimed={isAdminCreated && !biz.claimed_at} />
                    </Card>

                    <Card title="Preview link">
                        <p className="text-sm" style={{ color: ADMIN.cream }}>
                            Shows their latest website draft, even before it&apos;s published. Not listed on Google. To email it with a note, use Share preview in the builder.
                        </p>
                        <PreviewLinkControl businessId={biz.business_id} />
                    </Card>

                    {isAdminCreated && !biz.claimed_at && (
                        <Card title="Expiry">
                            <ExpiryControl businessId={biz.business_id} expiresAt={biz.claim_expires_at ?? null} expiredAt={biz.claim_expired_at ?? null} />
                        </Card>
                    )}

                    {isAdminCreated && !biz.claimed_at && !biz.claim_expired_at && (
                        <Card title="Invite">
                            <p className="text-sm" style={{ color: ADMIN.cream }}>
                                Emails {biz.email} a link to set their password and accept the terms.
                                {biz.published_site ? ' It includes a link to their live site.' : ''}
                            </p>
                            <InviteButton businessId={biz.business_id} invitedAt={biz.invited_at} inviteCount={biz.invite_count ?? 0} />
                        </Card>
                    )}

                    <Card title="Plan">
                        <p className="text-sm" style={{ color: ADMIN.cream }}>{describePlan(biz)}{biz.lifetime_reason ? ` · ${biz.lifetime_reason}` : ''}</p>
                        <PlanControl businessId={biz.business_id} current={currentPlan as any} />
                    </Card>

                    <Card title="History">
                        {detail.history.length === 0 ? (
                            <p className="text-sm" style={{ color: ADMIN.muted }}>No admin changes yet.</p>
                        ) : (
                            <ul className="flex flex-col gap-2 text-sm">
                                {detail.history.map(h => (
                                    <li key={h.id} className="flex flex-wrap gap-x-3">
                                        <span style={{ color: ADMIN.cream }}>{ACTIONS[h.action] ?? h.action}{h.action === 'set_plan' ? `: ${String(h.details.plan)}` : ''}</span>
                                        <span className="text-xs" style={{ color: ADMIN.muted }}>{new Date(h.at).toLocaleString()} · {h.by}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                </div>

                <div className="flex flex-col gap-4 min-w-0">
                    <Card title="At a glance">
                        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                            <dt style={{ color: ADMIN.muted }}>Email</dt><dd className="min-w-0 break-words">{biz.email}</dd>
                            <dt style={{ color: ADMIN.muted }}>Booking link</dt><dd className="min-w-0 break-words"><a href={site} target="_blank" rel="noreferrer" className="hover:underline">{biz.url_name}</a></dd>
                            <dt style={{ color: ADMIN.muted }}>Volume, 30 days</dt><dd>{money(detail.volume30dCents)}</dd>
                            <dt style={{ color: ADMIN.muted }}>Upcoming</dt><dd>{detail.upcomingCount} appointments</dd>
                            <dt style={{ color: ADMIN.muted }}>Last sign-in</dt><dd>{detail.lastSignInAt ? new Date(detail.lastSignInAt).toLocaleString() : 'Never'}</dd>
                            <dt style={{ color: ADMIN.muted }}>SMS</dt><dd>{biz.sms_enabled ? 'On' : 'Off'}</dd>
                            {biz.consent_note && <><dt style={{ color: ADMIN.muted }}>Agreed</dt><dd className="min-w-0 break-words">{biz.consent_note}</dd></>}
                        </dl>
                    </Card>
                    <Card title="Private notes">
                        <NotesEditor businessId={biz.business_id} initial={biz.admin_notes ?? ''} />
                    </Card>
                </div>
            </div>
        </>
    )
}
