import { redirect } from 'next/navigation'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import OpeningsClient from '@/features/openings/components/OpeningsClient'
import { bookingUrlLabel } from '@/lib/bookingUrl'
import { effectivePlanType } from '@/lib/beta'
import { loadEmailBrand } from '@/lib/email/brand'
import { fontPairing } from '@/features/siteBuilder/themes'
import { fetchBusinessUser, fetchUser } from '../actions'
import { loadPublicPricing } from '@/features/deals/server/load'
import { listingBadge, listingDeal } from '@/features/deals/deals'
import { startingPrice } from '@/features/services/pricing'

export const dynamic = 'force-dynamic'

export const metadata = {
    title: 'Share Openings',
}

/** Photo URLs anywhere in the website (cover, gallery, sections), for photo backgrounds. */
function sitePhotos(value: unknown, out: string[] = []): string[] {
    if (out.length >= 12 || !value || typeof value !== 'object') return out
    const v = value as Record<string, unknown>
    if (typeof v.url === 'string' && v.kind === 'image' && /^https:\/\//.test(v.url) && !out.includes(v.url)) out.push(v.url)
    for (const child of Object.values(v)) sitePhotos(child, out)
    return out
}

export default async function Page() {
    const user = await fetchUser()
    if (!user) redirect('/login')
    const business = await fetchBusinessUser(user.id)
    if (!business) redirect('/login')

    const supabase = await createClient()
    const admin = createAdminClient()
    const [{ data: services }, brand, { data: editor }] = await Promise.all([
        supabase.from('services').select('*').eq('business', business.business_id).order('created_at', { ascending: true }),
        loadEmailBrand(admin as any, business.business_id),
        admin.from('web_editors').select('builder_data, site_data').eq('business_id', business.business_id).maybeSingle(),
    ])
    const root = (editor?.builder_data as any)?.root?.props ?? {}
    // The website's script font (Site look), else its font pairing's.
    const scriptFont: string | null = root.scriptFont || fontPairing(root.fontPairing)?.script || null
    const photos = sitePhotos(editor?.builder_data ?? editor?.site_data)
    const logo = brand?.logoUrl ?? null
    // Deals anyone can get, as a badge per service (src/features/deals).
    const pricing = await loadPublicPricing(admin, business.business_id).catch(() => null)
    const serviceList = ((services ?? []) as any[]).map(s => {
        const listing = pricing ? listingDeal(pricing.deals, s, startingPrice(s), pricing.today, pricing.growth) : null
        return { id: s.id as string, name: s.name as string, deal: listing ? listingBadge(listing).label : null }
    })

    return (
        <OpeningsClient
            services={serviceList}
            businessName={business.business_name}
            bookingLink={bookingUrlLabel(business.url_name, '/book', business.email)}
            brand={{
                background: brand?.background ?? '#FAF7F2',
                card: brand?.card ?? '#FFFFFF',
                text: brand?.text ?? '#1A1818',
                accent: brand?.primary ?? (business.brand_color ?? '#C9974A'),
                headingFont: brand?.headingFont ?? 'Fraunces',
                bodyFont: brand?.bodyFont ?? 'Inter',
                scriptFont,
                logo,
            }}
            photos={photos}
            plan={effectivePlanType(business.plan_type) === 'GROWTH' ? 'GROWTH' : 'STARTER'}
        />
    )
}
