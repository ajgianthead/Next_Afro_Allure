import { notFound } from 'next/navigation'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { effectivePlanType } from '@/lib/beta'
import { bookingUrl } from '@/lib/bookingUrl'
import { BuilderEditor } from '@/features/builder/editor/BuilderEditor'
import { loadBuilderEditor } from '@/features/builder/server/loadEditor'
import { loadBuilderExtras } from '@/features/builder/server/loadExtras'

export const dynamic = 'force-dynamic'

/** The website builder for any business, for the admin (the /admin layout checks access). Edits save to the business's draft. */
export default async function AdminWebsitePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const db = createAdminClient()
    const { data: biz } = await db.from('business_users').select('business_id, url_name, plan_type').eq('business_id', id).maybeSingle()
    if (!biz) notFound()

    const loaded = await loadBuilderEditor(biz.business_id, db as any)
    if (!loaded) notFound()
    const extras = await loadBuilderExtras(biz.business_id, loaded.info, '')
    const plan = effectivePlanType(biz.plan_type) === 'GROWTH' ? 'GROWTH' : 'STARTER'

    return (
        <BuilderEditor
            page={loaded.page}
            live={loaded.live}
            site={loaded.site}
            metadata={{ info: loaded.info, basePath: '', planType: plan, businessId: biz.business_id, ...extras }}
            info={loaded.info}
            businessId={biz.business_id}
            plan={plan}
            siteUrl={bookingUrl(biz.url_name ?? '')}
            publishedAt={loaded.publishedAt}
            backHref={`/admin/businesses/${biz.business_id}`}
            adminFor={biz.business_id}
        />
    )
}
