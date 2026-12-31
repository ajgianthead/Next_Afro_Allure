import type { SupabaseClient } from "@supabase/supabase-js"
import { DateTime } from "luxon"
import { createAdminClient } from "@/app/utils/supabase/admin"
import { loadBusyVia, loadSlotSetupVia } from "@/features/availability/server/slotData"

/**
 * What the public booking/reschedule pages need to know about existing
 * appointments: only when the business is busy. Never client names,
 * contact details or payment info — those pages are visible to anyone.
 * Each ends after its rest time, and the list starts at the beginning of
 * this week/month so daily, weekly and monthly limits can be counted.
 */
export interface BusyInterval {
    start: string
    end: string
    /** Personal-calendar busy time: blocks like a break, not counted as an appointment. */
    hold?: boolean
}

export async function getBusyIntervals(supabase: SupabaseClient<any, any, any> | null, businessId: string, opts: { excludeAppointmentId?: string } = {}): Promise<BusyInterval[]> {
    // Supabase's HTTPS client, as before: public pages don't use the direct Postgres connection.
    const db = supabase ?? createAdminClient()
    const setup = await loadSlotSetupVia(db, businessId)
    const now = DateTime.now()
    return loadBusyVia(db, businessId, {
        from: now.toMillis(),
        to: now.plus({ months: 13 }).toMillis(),
        tz: setup.tz,
        defaultRestMinutes: setup.scheduling.restMinutes,
        excludeAppointmentId: opts.excludeAppointmentId,
    })
}
