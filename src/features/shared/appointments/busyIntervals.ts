import type { SupabaseClient } from "@supabase/supabase-js"
import { DateTime } from "luxon"
import pool from "@/app/utils/dbPool"
import { loadBusy, loadSlotSetup } from "@/features/availability/server/slotData"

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
}

export async function getBusyIntervals(_supabase: SupabaseClient<any, any, any> | null, businessId: string, opts: { excludeAppointmentId?: string } = {}): Promise<BusyInterval[]> {
    const setup = await loadSlotSetup(pool, businessId)
    const now = DateTime.now()
    return loadBusy(pool, businessId, {
        from: now.toMillis(),
        to: now.plus({ months: 13 }).toMillis(),
        tz: setup.tz,
        defaultRestMinutes: setup.scheduling.restMinutes,
        excludeAppointmentId: opts.excludeAppointmentId,
    })
}
