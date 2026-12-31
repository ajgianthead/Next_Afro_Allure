import type { Metadata } from 'next'
import '../for-businesses/forBusinesses.css'
import '@/features/marketing/components/marketing.css'
import { fetchUser } from 'app/dashboard/(other)/actions'
import { MarketingNav } from '@/features/marketing/components/MarketingNav'
import { PricingPlans } from '@/features/marketing/components/PricingPlans'
import { PlanComparison } from '@/features/marketing/components/PlanComparison'
import { FEATURE_LINKS } from '@/features/marketing/menu'
import { GROWTH_MONTHLY_CENTS, STARTER_LIMITS, TRIAL_DAYS, dollars } from '@/features/billing/plans'
import { pageMetadata } from '@/lib/seo/metadata'
import { JsonLd, breadcrumbLd, organizationLd, softwareApplicationLd } from '@/lib/seo/jsonLd'

export const metadata: Metadata = pageMetadata({
    title: `Pricing: Free Starter Plan or Growth at ${dollars(GROWTH_MONTHLY_CENTS)}/mo`,
    description: `Start free on Starter (${STARTER_LIMITS.bookingsPerMonth} bookings a month), or try Growth free for ${TRIAL_DAYS} days and pay only standard card processing. No platform fee on Growth.`,
    path: '/pricing',
})

const WARM = '#FAF7F2'
const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const SERIF = "'Fraunces', 'Times New Roman', serif"
const SANS = "'Inter', system-ui, sans-serif"

export default async function Page() {
    const user = await fetchUser()
    return (
        <div className="aa-business-root" style={{ background: WARM, color: INK, fontFamily: SANS, width: '100%' }}>
            <JsonLd data={[organizationLd(), softwareApplicationLd(), breadcrumbLd([['Home', '/'], ['Pricing', '/pricing']])]} />
            <MarketingNav isLoggedIn={!!user} />
            <PricingPlans headingAs="h1" />
            <PlanComparison />
            <section className="aa-section" style={{ padding: '0 56px 110px' }}>
                <div style={{ maxWidth: 1100, margin: '0 auto', borderTop: `1px solid ${LINE}`, paddingTop: 56 }}>
                    <h2 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 'clamp(28px, 3.2vw, 40px)', letterSpacing: '-.02em', margin: '0 0 24px' }}>
                        See how each feature works
                    </h2>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
                        {FEATURE_LINKS.map(l => (
                            <li key={l.href}>
                                <a href={l.href} style={{ display: 'block', padding: '18px 20px', borderRadius: 16, background: '#fff', border: `1px solid ${LINE}`, color: INK, textDecoration: 'none' }}>
                                    <span style={{ fontWeight: 600, fontSize: 15 }}>{l.label}</span>
                                    {l.blurb && <span style={{ display: 'block', fontSize: 13, color: MUTED, marginTop: 4 }}>{l.blurb}</span>}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <p style={{ fontSize: 15, color: MUTED, margin: '32px 0 0' }}>
                        Want the full tour? See <a href="/for-businesses" style={{ color: INK }}>AfroAllure for businesses</a>.
                    </p>
                </div>
            </section>
        </div>
    )
}
