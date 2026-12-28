import { createAdminClient } from '@/app/utils/supabase/admin'

/**
 * A prospect site (made by the admin before the owner has an account) holds
 * this web address. Read with the service role: prospects aren't visible to
 * signed-in owners or visitors. The database refuses the name too.
 */
export async function heldByProspect(urlName: string): Promise<boolean> {
    const { data } = await createAdminClient().from('prospect_sites' as any).select('id').eq('url_name', urlName).limit(1)
    return !!(data && data.length)
}
