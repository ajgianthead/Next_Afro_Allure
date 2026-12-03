import type { SupabaseClient } from '@supabase/supabase-js'
import { effectivePlanType, type PlanType } from './beta'
import { feeTierFor, type FeeTier } from './fees'

/** The plan a business is on right now, for feature gates. */
export async function getEffectivePlanType(
    supabase: SupabaseClient<any, any, any>,
    businessId: string
): Promise<PlanType> {
    const { data } = await supabase
        .from('business_users')
        .select('plan_type')
        .eq('business_id', businessId)
        .maybeSingle()
    return effectivePlanType(data?.plan_type as PlanType | null | undefined)
}

/**
 * The fee tier to charge a business's payment at, read from the database at
 * the moment of the transaction: Pro only with a live Growth subscription.
 * plan_type and subscription_status can't be written by businesses (column
 * grants in 20261005000000_row_level_security.sql) — only the subscription
 * webhook and server jobs set them. Pass an admin (service-role) client.
 */
export async function getFeeTier(supabase: SupabaseClient<any, any, any>, businessId: string): Promise<FeeTier> {
    const { data, error } = await supabase
        .from('business_users')
        .select('plan_type, subscription_status')
        .eq('business_id', businessId)
        .maybeSingle()
    if (error) throw new Error(`Couldn't read the business's plan: ${error.message}`)
    return feeTierFor(data)
}
