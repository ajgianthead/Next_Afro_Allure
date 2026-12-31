import { formatPrice } from '@/features/services/utils'
import { parseStyleOptions, startingPrice } from '@/features/services/pricing'
import { loadPublicPricing, type PublicPricing } from '@/features/deals/server/load'
import { listingBadge, listingDeal } from '@/features/deals/deals'
import { shownCents } from '@/features/deals/processingFee'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { parseRefundPolicy, policySiteSummary } from '@/features/refunds/policy'
import { fallbackBio, feeSummaries, formatHours, parseSiteData, priceLabel, ratingSummary, type SiteData, type SiteInfo, type SiteReview } from '../siteData'
import { parseLateFee } from '@/features/lateFees/lateFee'
import { parseNoShowFee } from '@/features/noShowFees/noShowFee'

/**
 * Public data for a template site. Deliberately NOT a server action (server
 * actions are public endpoints): it runs with the service role, so it only
 * returns what's shown on the public page. The full street address is never
 * included; clients get it once a booking is confirmed.
 */
export async function loadSiteInfo(businessId: string): Promise<SiteInfo | null> {
    const db = createAdminClient()
    const { data: business } = await db
        .from('business_users')
        .select('business_name, url_name, account_settings, default_availability, booking_policies')
        .eq('business_id', businessId)
        .maybeSingle()
    if (!business) return null

    const [servicesRes, scheduleRes, policyRes, reviewsRes, profileRes] = await Promise.all([
        // '*' so this works before and after the service catalog migration (category_id).
        db.from('services').select('*').eq('business', businessId).order('created_at', { ascending: true }),
        business.default_availability
            ? db.from('availabilities').select('availability_data').eq('id', business.default_availability).eq('business_id', businessId).maybeSingle()
            : db.from('availabilities').select('availability_data').eq('business_id', businessId).order('created_at', { ascending: true }).limit(1).maybeSingle(),
        business.booking_policies
            ? db.from('business_policies').select('*').eq('id', business.booking_policies).maybeSingle()
            : db.from('business_policies').select('*').eq('business', businessId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        db.from('reviews').select('name, rating, details, created_at').eq('business_id', businessId).order('created_at', { ascending: false }).limit(30),
        db.from('marketplace_profile').select('business_bio').eq('business_id', businessId).maybeSingle(),
    ])

    const address = ((business.account_settings ?? {}) as Record<string, any>).business_address ?? {}
    const travels = !!address.no_address
    const city = typeof address.city === 'string' ? address.city.trim() : ''
    const state = typeof address.state === 'string' ? address.state.trim().toUpperCase() : ''
    const place = !travels && city ? (state ? `${city}, ${state}` : city) : null

    // The business's categories, in its order (none before the migration, or if it hasn't made any).
    const { data: categoryRows } = await db.from('service_categories' as any).select('id, name, position').eq('business_id', businessId).order('position')
    const cats = new Map(((categoryRows ?? []) as any[]).map((c, i) => [c.id as string, { name: c.name as string, order: i }]))
    const rows = [...((servicesRes.data ?? []) as any[])]
    if (cats.size) rows.sort((a, b) => (cats.get(a.category_id)?.order ?? 999) - (cats.get(b.category_id)?.order ?? 999))
    // Deals anyone can get, and all-in prices for California (src/features/deals).
    const pricing = await loadPublicPricing(db, businessId).catch(() => null)
    const services = rows.map(s => ({
        id: s.id,
        name: s.name,
        description: s.description ?? '',
        // Its category; businesses without categories keep grouping by their first keyword.
        category: cats.size
            ? (cats.get(s.category_id)?.name ?? 'More services')
            : ((s.categories ?? []) as string[]).map(x => x.trim()).find(Boolean) ?? '',
        photo: /^https:\/\//.test(s.photo_url ?? '') ? s.photo_url : null,
        ...priceLabel({ price: s.price, length: s.length, style_options: s.style_options }),
        ...dealPrice(s, pricing),
    }))

    const reviews: SiteReview[] = (reviewsRes.data ?? [])
        .filter(r => (r.details ?? '').trim())
        .map(r => ({ name: (r.name ?? '').trim() || 'Client', rating: Math.max(0, Math.min(5, Math.round(Number(r.rating ?? 0)))), text: (r.details ?? '').trim().slice(0, 600) }))

    const policy = policyRes.data
    const marketplaceBio = (profileRes.data?.business_bio ?? '').trim()

    return {
        businessName: business.business_name,
        urlName: business.url_name,
        place,
        travels,
        services,
        hours: formatHours((scheduleRes.data?.availability_data as any)?.week),
        policies: {
            cancelDays: Number(policy?.cancel_day_limit ?? 0) || 0,
            rescheduleDays: Number(policy?.reschedule_day_limit ?? 0) || 0,
            readBeforeBooking: (policy?.read_before_booking ?? '').trim(),
            ...feeSummaries({ deposit: policy?.deposit, lateFee: parseLateFee(policy?.late_fee), noShowFee: parseNoShowFee(policy?.no_show_fee) }),
            ...refundSummary(policy?.refund_policy, !!(policy?.deposit as { enabled?: boolean } | null)?.enabled),
        },
        reviews: reviews.slice(0, 12),
        rating: ratingSummary(reviews),
        fallbackBio: marketplaceBio || fallbackBio(business.business_name, services.map(s => s.name), place),
    }
}

/** The business's template site settings, or null when it has no template site. */
export async function loadSiteData(businessId: string): Promise<{ siteData: SiteData; type: string | null } | null> {
    const db = createAdminClient()
    const { data } = await db.from('web_editors').select('type, site_data').eq('business_id', businessId).maybeSingle()
    if (!data) return null
    return { siteData: parseSiteData(data.site_data), type: data.type }
}

/** The refund policy's lines for the website, when the business has one. */
function refundSummary(raw: unknown, hasDeposit: boolean) {
    const p = parseRefundPolicy(raw)
    if (!p) return {}
    const s = policySiteSummary(p, hasDeposit)
    return { cancellation: s.cancel, reschedule: s.reschedule, lateCancel: s.lateCancel, refundNotes: s.notes, refundLines: [...s.lines, ...(s.notes ? [s.notes] : [])] }
}

/** Price fields for a service with its deal (struck "was" price) and all-in fee. */
function dealPrice(s: any, pricing: PublicPricing | null): { price?: string; wasPrice?: string; deal?: { label: string; detail: string } | null } {
    if (!pricing) return {}
    const options = parseStyleOptions(s.style_options)
    const from = startingPrice(s)
    if (from <= 0) return {}
    const listing = listingDeal(pricing.deals, s, from, pricing.today, pricing.growth)
    const label = (cents: number) => `${options ? 'from ' : ''}${formatPrice(shownCents(pricing, cents))}`
    const out: { price?: string; wasPrice?: string; deal?: { label: string; detail: string } | null } = {}
    if (pricing.allIn) out.price = label(from)
    if (listing) {
        out.deal = listingBadge(listing)
        if (!listing.partial) { out.wasPrice = label(from); out.price = label(listing.priceCents) }
    }
    return out
}
