'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { publishSiteForBusinessAction, sendSiteForReviewAction } from '@/features/admin/server/actions'
import { ADMIN, buttonStyle } from '../../ui'

/**
 * Build a business's site in the builder, then send it to the owner to review
 * (it stays a draft until they publish) or publish it with their OK. Accounts
 * you set up that they haven't claimed yet can be published straight away.
 */
export function SiteControls({ businessId, hasDraft, unpublishedChanges, publishedAt, unclaimed }: {
    businessId: string
    hasDraft: boolean
    unpublishedChanges: boolean
    publishedAt: string | null
    unclaimed: boolean
}) {
    const router = useRouter()
    const [approved, setApproved] = useState(false)
    const [busy, setBusy] = useState<'review' | 'publish' | null>(null)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

    async function act(kind: 'review' | 'publish') {
        setBusy(kind)
        setMsg(null)
        const res = kind === 'review' ? await sendSiteForReviewAction(businessId) : await publishSiteForBusinessAction(businessId, approved)
        setBusy(null)
        setMsg(res.ok
            ? { ok: true, text: kind === 'review' ? 'Sent. It\'s in their website editor for them to review and publish.' : 'Published. Their site is live.' }
            : { ok: false, text: res.error })
        if (res.ok || res.error.startsWith('Published')) router.refresh()
    }

    const status = !hasDraft ? 'No site yet.'
        : publishedAt && !unpublishedChanges ? `Live since ${new Date(publishedAt).toLocaleDateString()}.`
            : publishedAt ? `Live since ${new Date(publishedAt).toLocaleDateString()}, with changes that aren't published yet.`
                : 'Built, not published yet.'

    return (
        <div className="flex flex-col gap-3 text-sm">
            <p style={{ color: ADMIN.cream }}>{status}</p>
            <div>
                <Link href={`/admin/businesses/${businessId}/website`} className="inline-block text-sm px-3.5 py-2 rounded-lg font-medium" style={buttonStyle(!hasDraft)}>
                    {hasDraft ? 'Edit their site' : 'Build their site'}
                </Link>
            </div>

            {hasDraft && (unpublishedChanges || !publishedAt) && (
                unclaimed ? (
                    <div className="flex flex-col gap-2">
                        <p className="text-xs" style={{ color: ADMIN.muted }}>They haven&apos;t claimed the account yet, so you can publish it now. Their invite links to the live site.</p>
                        <div>
                            <button type="button" onClick={() => act('publish')} disabled={!!busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                                {busy === 'publish' ? 'Publishing…' : 'Publish site'}
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        <div>
                            <button type="button" onClick={() => act('review')} disabled={!!busy} className="text-sm px-3.5 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                                {busy === 'review' ? 'Sending…' : 'Send to owner to review'}
                            </button>
                        </div>
                        <p className="text-xs" style={{ color: ADMIN.muted }}>Emails them that a new site is waiting in their website editor. It goes live when they press Publish.</p>
                        <label htmlFor="owner-approved" className="flex items-center gap-2 text-xs mt-1 cursor-pointer" style={{ color: ADMIN.cream }}>
                            <input id="owner-approved" type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} />
                            The owner approved this site (for example over DM)
                        </label>
                        <div>
                            <button type="button" onClick={() => act('publish')} disabled={!!busy || !approved} className="text-sm px-3.5 py-2 rounded-lg disabled:opacity-40" style={buttonStyle()}>
                                {busy === 'publish' ? 'Publishing…' : 'Publish now'}
                            </button>
                        </div>
                    </div>
                )
            )}
            {msg && <p className="text-xs" role="status" style={{ color: msg.ok ? ADMIN.green : ADMIN.red }}>{msg.text}</p>}
        </div>
    )
}
