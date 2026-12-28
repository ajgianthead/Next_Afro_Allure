import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { effectivePlanType } from '@/lib/beta'
import { BuilderPage } from '@/features/builder/render/BuilderPage'
import { sanitizePage } from '@/features/builder/page'
import { loadBuilderExtras } from '@/features/builder/server/loadExtras'
import { loadSiteInfo } from '@/features/siteBuilder/server/loadSite'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
    title: 'Website preview',
    robots: { index: false, follow: false },
}

/** A business's website draft, from a preview link the admin sent. Not indexed; Book goes to their real booking page. */
export default async function BusinessPreviewPage({ params }: { params: Promise<{ code: string }> }) {
    const { code } = await params
    if (!/^[a-z0-9]{6,40}$/.test(code)) notFound()
    const db = createAdminClient() as any
    const { data: row } = await db.from('web_editors').select('business_id, builder_draft, builder_data').eq('preview_code', code).maybeSingle()
    if (!row) notFound()
    const { data: biz } = await db.from('business_users').select('business_name, url_name, plan_type, claim_expired_at').eq('business_id', row.business_id).maybeSingle()
    if (!biz || biz.claim_expired_at) notFound()
    const clean = [row.builder_draft, row.builder_data].map(p => (p ? sanitizePage(p) : null)).find(p => p?.ok)
    const info = clean?.ok ? await loadSiteInfo(row.business_id) : null
    if (!clean?.ok || !info) notFound()
    const basePath = `/business/${biz.url_name}`
    const extras = await loadBuilderExtras(row.business_id, info, basePath)
    const planType = effectivePlanType(biz.plan_type) === 'GROWTH' ? 'GROWTH' : 'STARTER'
    return (
        <div className="min-h-screen">
            <div className="relative z-[60] px-4 py-2.5 text-center text-[13px] sm:px-6" style={{ background: '#0F0E0E', color: '#FFFFFF', fontFamily: 'Inter, system-ui, sans-serif' }}>
                <span className="font-semibold">Preview of the new {biz.business_name} website.</span> It isn&apos;t live yet.
            </div>
            <BuilderPage page={clean.page} metadata={{ info, basePath, planType, businessId: row.business_id, ...extras }} />
        </div>
    )
}
