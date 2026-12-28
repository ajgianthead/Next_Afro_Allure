import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BuilderPage } from '@/features/builder/render/BuilderPage'
import { sanitizePage } from '@/features/builder/page'
import { previewableProspect } from '@/features/prospects/server/queries'
import { previewPath, prospectSiteInfo } from '@/features/prospects/model'
import { ClaimBar } from '@/features/prospects/components/ClaimBar'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
    const { code } = await params
    const p = await previewableProspect(code)
    return {
        title: p ? `${p.business_name} (preview)` : 'Site not found',
        robots: { index: false, follow: false },
    }
}

/**
 * A website the admin built before the owner has an account, as it will look
 * live, with a bar to claim it. Not indexed; Book opens the claim form.
 */
export default async function PreviewPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ claim?: string }> }) {
    const { code } = await params
    const { claim } = await searchParams
    const p = await previewableProspect(code)
    const clean = p ? sanitizePage(p.page) : null
    if (!p || !clean?.ok) notFound()
    const info = prospectSiteInfo(p)
    const planType = p.plan.kind === 'starter' ? 'STARTER' : 'GROWTH'
    return (
        <div className="min-h-screen">
            <ClaimBar code={p.code} businessName={p.business_name} sent={p.status === 'sent'} openOnLoad={claim === '1'} expiresAt={p.expires_at} />
            <BuilderPage page={clean.page} metadata={{ info, basePath: previewPath(p.code), planType }} />
        </div>
    )
}
