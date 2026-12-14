'use server'

import type { SupabaseClient } from '@supabase/supabase-js'
import { effectivePlanType } from '@/lib/beta'
import { createClient } from "@/app/utils/supabase/server"
import { createAdminClient } from "@/app/utils/supabase/admin"

/** The caller's database client when one is passed from server code (the admin setting up a business), else the signed-in user's. */
const clientOr = async (db?: SupabaseClient): Promise<Awaited<ReturnType<typeof createClient>>> =>
    db && typeof (db as any).from === 'function' ? (db as any) : await createClient()


export const checkAvailabilityToServices = async (availabilityId: string) => {
    const supabase = await createClient();
    const { data, error } = await supabase.from('services').select().eq('availability', availabilityId)

    if (error) {
        return error
    }
    if (data?.length) {
        return { attachedServices: true }
    }
    return { attachedServices: false }
}

// Business hours are public (booking and reschedule pages need them), so
// this reads with the service role; it returns schedules only.
export const getAvailabilitiesAction = async (businessId: string) => {
    const supabase = createAdminClient()
    const { data, error } = await supabase
        .from('availabilities')
        .select('business_users(default_availability), *')
        .eq('business_id', businessId)
    if (error) throw new Error(error.message)
    return {
        availabilities: data,
        defaultAvailability: data[0]?.business_users?.default_availability ?? null,
    }
}

export const createAvailabilityAction = async (businessId: string, availabilityData: any, db?: SupabaseClient) => {
    const supabase = await clientOr(db)

    const [{ data: planData }, { count }] = await Promise.all([
        supabase.from('business_users').select('plan_type').eq('business_id', businessId).single(),
        supabase.from('availabilities').select('*', { count: 'exact', head: true }).eq('business_id', businessId),
    ])

    if (effectivePlanType(planData?.plan_type) === 'STARTER' && (count ?? 0) >= 1) {
        throw new Error('AVAILABILITY_LIMIT_REACHED')
    }

    const { data, error } = await supabase
        .from('availabilities')
        .insert([{ availability_data: availabilityData, business_id: businessId, id: availabilityData.id }])
        .select()
        .single()
    if (error) throw new Error(error.message)
    return data
}

export const updateAvailabilityAction = async (
    businessId: string,
    availability: any,
    id: string,
    defaultAvailability: string,
    db?: SupabaseClient
) => {
    const supabase = await clientOr(db)
    const { data: old, error: fetchError } = await supabase
        .from('availabilities')
        .select('id, business_users(default_availability)')
        .eq('id', id)
        .eq('business_id', businessId)
    if (fetchError) throw new Error(fetchError.message)
    if (!old?.length) throw new Error('Availability not found')

    const { data, error } = await supabase
        .from('availabilities')
        .update({ availability_data: availability })
        .eq('id', id)
        .eq('business_id', businessId)
        .select('*')
        .single()
    if (error) throw new Error(error.message)

    if (defaultAvailability !== old[0].business_users?.default_availability) {
        await supabase
            .from('business_users')
            .update({ default_availability: defaultAvailability })
            .eq('business_id', businessId)
    }

    return data
}

export const deleteAvailabilityAction = async (businessId: string, availabilityId: string, db?: SupabaseClient) => {
    const supabase = await clientOr(db)

    const { data: attached, error: serviceError } = await supabase
        .from('services')
        .select('id')
        .eq('availability', availabilityId)
    if (serviceError) throw new Error(serviceError.message)
    if (attached?.length) throw new Error('Cannot delete availability with attached services')

    // Keep businesses from deleting their last remaining availability — enforced
    // client-side too, but that can be bypassed by a stale tab or a direct call.
    const { count } = await supabase
        .from('availabilities')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', businessId)
    if ((count ?? 0) <= 1) {
        throw new Error('You must have at least one availability.')
    }

    const { data, error } = await supabase
        .from('availabilities')
        .delete()
        .eq('id', availabilityId)
        .eq('business_id', businessId)
        .select()
        .single()
    if (error) throw new Error(error.message)
    return data
}
