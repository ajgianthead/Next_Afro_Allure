import type { Metadata } from 'next'
import Link from 'next/link'
import { sanitizePage } from '@/features/builder/page'
import { claimableProspect } from '@/features/prospects/server/queries'
import { previewPath, prospectSiteInfo } from '@/features/prospects/model'
import { ClaimForm } from '@/features/prospects/components/ClaimForm'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
    title: 'Claim your website',
    robots: { index: false, follow: false },
}

/** The emailed claim link: set a password, accept the terms, and the account is made with the site in it. */
export default async function ClaimPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ t?: string }> }) {
    const { code } = await params
    const { t } = await searchParams
    const p = t ? await claimableProspect(code, t) : null
    const clean = p ? sanitizePage(p.page) : null

    if (!p || !clean?.ok) {
        return (
            <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center" style={{ background: '#FAF7F2', color: '#1A1818', fontFamily: 'Inter, system-ui, sans-serif' }}>
                <h1 className="text-3xl" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>This link doesn&apos;t work any more</h1>
                <p className="max-w-md text-[15px]" style={{ color: '#6F6863' }}>
                    The site may already be claimed, or it expired. If you already set your password, log in. Otherwise reply to our email and we&apos;ll help.
                </p>
                <Link href="/login?next=/dashboard" className="rounded-full px-5 py-2.5 text-sm font-semibold" style={{ background: '#1A1818', color: '#FFFFFF' }}>Log in</Link>
            </main>
        )
    }

    const info = prospectSiteInfo(p)
    return (
        <ClaimForm
            code={p.code}
            token={t!}
            email={p.owner_email!}
            businessName={p.business_name}
            previewHref={previewPath(p.code)}
            page={clean.page}
            info={info}
            planType={p.plan.kind === 'starter' ? 'STARTER' : 'GROWTH'}
            expiresAt={p.expires_at}
        />
    )
}
