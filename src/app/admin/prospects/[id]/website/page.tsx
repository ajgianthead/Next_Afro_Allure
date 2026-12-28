import { notFound } from 'next/navigation'
import { BuilderEditor } from '@/features/builder/editor/BuilderEditor'
import { getProspect } from '@/features/prospects/server/queries'
import { previewPath, prospectSiteInfo } from '@/features/prospects/model'

export const dynamic = 'force-dynamic'

/** The website builder for a prospect site (no account yet). Edits save to the prospect. */
export default async function ProspectWebsitePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const p = await getProspect(id)
    if (!p || (p.status !== 'draft' && p.status !== 'sent')) notFound()
    const info = prospectSiteInfo(p)
    // The plan they get when they claim it decides which layouts can go live.
    const plan = p.plan.kind === 'starter' ? 'STARTER' : 'GROWTH'

    return (
        <BuilderEditor
            page={p.page}
            site={null}
            metadata={{ info, basePath: previewPath(p.code), planType: plan }}
            info={info}
            businessId={p.id}
            plan={plan}
            siteUrl={previewPath(p.code)}
            publishedAt={null}
            backHref={`/admin/prospects/${p.id}`}
            prospect={p.id}
        />
    )
}
