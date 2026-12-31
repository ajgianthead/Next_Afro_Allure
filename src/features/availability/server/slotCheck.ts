import { createAdminClient } from '@/app/utils/supabase/admin'
import { slotIsOpenVia } from './slotData'

/**
 * Server check: is `start` one of the times the booking page offers for this
 * service's schedule? Same hours, breaks, rest and scheduling rules as the
 * page, in the business's timezone (slotData.ts). Over Supabase's HTTPS client.
 */
export async function isSlotOpen(opts: {
    businessId: string
    availabilityId: string
    start: string
    durationMinutes: number
    serviceId?: string | null
    /** The appointment being moved, so it doesn't block itself. */
    excludeAppointmentId?: string
}): Promise<boolean> {
    const admin = createAdminClient()
    const { data: row } = await admin.from('availabilities').select('availability_data')
        .eq('id', opts.availabilityId).eq('business_id', opts.businessId).maybeSingle()
    if (!row?.availability_data) return false
    return slotIsOpenVia(admin, { ...opts, availability: row.availability_data })
}
