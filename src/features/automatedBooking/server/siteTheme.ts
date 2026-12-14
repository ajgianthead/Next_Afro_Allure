import { createAdminClient } from '@/app/utils/supabase/admin'
import type { BookingTheme } from '../types/theme'

export interface BusinessSiteTheme {
    businessName: string
    urlName: string
    theme: BookingTheme | null
}

/**
 * Name, URL and booking theme of a business, for pages clients land on after
 * booking or paying. Deliberately NOT a server action: it only feeds server
 * pages and returns nothing private.
 */
export async function fetchBusinessSiteTheme(by: { urlName: string } | { businessId: string }): Promise<BusinessSiteTheme | null> {
    const supabase = createAdminClient()
    const query = supabase.from('business_users').select('business_id, business_name, url_name')
    const { data: business } = await ('urlName' in by
        ? query.eq('url_name', by.urlName)
        : query.eq('business_id', by.businessId)
    ).maybeSingle()
    if (!business?.url_name) return null

    const { data: editor } = await supabase
        .from('web_editors')
        .select('theme_data')
        .eq('business_id', business.business_id)
        .maybeSingle()

    return {
        businessName: business.business_name ?? '',
        urlName: business.url_name,
        theme: (editor?.theme_data ?? null) as BookingTheme | null,
    }
}
