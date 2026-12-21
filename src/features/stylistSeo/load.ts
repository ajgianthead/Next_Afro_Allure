import { cache } from 'react'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { buildProfile, isThin, type StylistProfile } from './profile'

/**
 * The stylist profile for a booking site, or null when no business has this
 * url_name. Not a server action (those are public endpoints): it runs with the
 * service role, and only returns what the public page already shows. Cached
 * per request, so the page's metadata and body share one read.
 */
export const loadStylistProfile = cache(async (urlName: string): Promise<StylistProfile | null> => {
    const db = createAdminClient()
    const { data: business } = await db
        .from('business_users')
        .select('business_id, business_name, url_name, published_site, account_settings, web_editors(type, site_data, builder_data, editor_data)')
        .eq('url_name', urlName)
        .maybeSingle()
    if (!business) return null

    const [servicesRes, profileRes] = await Promise.all([
        db.from('services').select('name, photo_url').eq('business', business.business_id).order('created_at', { ascending: true }),
        db.from('marketplace_profile').select('business_bio').eq('business_id', business.business_id).maybeSingle(),
    ])
    const editors = business.web_editors as unknown
    const editor = (Array.isArray(editors) ? editors[0] : editors) ?? null

    return buildProfile({
        business,
        editor,
        services: servicesRes.data ?? [],
        marketplaceBio: profileRes.data?.business_bio ?? null,
    })
})

/**
 * Every stylist site worth a search result: published and not thin. Three
 * queries for all businesses, for the root sitemap.
 */
export async function listIndexableStylists(): Promise<StylistProfile[]> {
    const db = createAdminClient()
    const [businessesRes, servicesRes, profilesRes] = await Promise.all([
        db.from('business_users').select('business_id, business_name, url_name, published_site, account_settings, web_editors(type, site_data, builder_data, editor_data)'),
        db.from('services').select('business, name, photo_url').order('created_at', { ascending: true }),
        db.from('marketplace_profile').select('business_id, business_bio'),
    ])
    if (businessesRes.error) throw new Error(`Could not list businesses: ${businessesRes.error.message}`)
    const servicesBy = new Map<string, { name: string | null; photo_url: string | null }[]>()
    for (const s of servicesRes.data ?? []) servicesBy.set(s.business, [...(servicesBy.get(s.business) ?? []), s])
    const bioBy = new Map((profilesRes.data ?? []).map(p => [p.business_id, p.business_bio]))

    return (businessesRes.data ?? [])
        .map(business => {
            const editors = business.web_editors as unknown
            return buildProfile({
                business,
                editor: (Array.isArray(editors) ? editors[0] : editors) ?? null,
                services: servicesBy.get(business.business_id) ?? [],
                marketplaceBio: bioBy.get(business.business_id) ?? null,
            })
        })
        .filter(p => p.published && !isThin(p))
}
