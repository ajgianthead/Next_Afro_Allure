import pool from '@/app/utils/dbPool'
import { slotIsOpen } from './slotData'

/**
 * Server check: is `start` one of the times the booking page offers for this
 * service's schedule? Same hours, breaks, rest and scheduling rules as the
 * page, in the business's timezone (slotData.ts).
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
    const { rows: [row] } = await pool.query(
        `SELECT availability_data FROM availabilities WHERE id = $1 AND business_id = $2`,
        [opts.availabilityId, opts.businessId]
    )
    if (!row?.availability_data) return false
    return slotIsOpen(pool, { ...opts, availability: row.availability_data })
}
