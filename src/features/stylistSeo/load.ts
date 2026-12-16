import { cache } from 'react'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { buildProfile, type StylistProfile } from './profile'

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
