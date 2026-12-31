'use server'

// Day Timeline edits: the rest after one appointment, and one day's breaks.
// Only for the signed-in business's own appointments and availabilities.

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import type { TimeRange } from '../utils'
import { hasColumn } from '@/lib/db/columns'

type Result = { ok: true } | { ok: false; error: string }

/** Rest after one appointment, in minutes; null goes back to the business default. */
export async function setAppointmentRestAction(appointmentId: string, minutes: number | null): Promise<Result> {
    let businessId: string
    try { businessId = await requireOwnBusinessId() } catch { return { ok: false, error: 'Please sign in again.' } }
    const rest = minutes === null ? null : Math.round(Number(minutes))
    if (rest !== null && !(Number.isInteger(rest) && rest >= 0 && rest <= 240)) return { ok: false, error: 'Rest can be up to 4 hours.' }
    if (!(await hasColumn('appointments', 'rest_minutes'))) return { ok: false, error: 'Rest times aren’t available yet. Please try again later.' }
    const { data, error } = await createAdminClient().from('appointments')
        .update({ rest_minutes: rest }).eq('id', appointmentId).eq('business', businessId).select('id')
    if (error) return { ok: false, error: error.message }
    if (!data?.length) return { ok: false, error: 'Appointment not found.' }
    revalidatePath('/dashboard/appointments')
    return { ok: true }
}

const validRange = (r: TimeRange) =>
    !!r?.start && !!r?.end
    && [r.start.hour, r.start.minute, r.end.hour, r.end.minute].every(n => Number.isInteger(n) && n >= 0)
    && r.start.hour < 24 && r.end.hour < 24 && r.start.minute < 60 && r.end.minute < 60
    && r.end.hour * 60 + r.end.minute > r.start.hour * 60 + r.start.minute

/**
 * Breaks for one date ("yyyy/MM/dd") on one availability: they replace that
 * weekday's breaks for the date. `null` removes the override (weekday breaks again).
 */
export async function setDayBreaksAction(availabilityId: string, date: string, breaks: TimeRange[] | null): Promise<Result> {
    let businessId: string
    try { businessId = await requireOwnBusinessId() } catch { return { ok: false, error: 'Please sign in again.' } }
    if (!/^\d{4}\/\d{2}\/\d{2}$/.test(date)) return { ok: false, error: 'Invalid date.' }
    if (breaks && (breaks.length > 10 || !breaks.every(validRange))) return { ok: false, error: 'Each break needs an end after its start.' }
    const admin = createAdminClient()
    const { data: row } = await admin.from('availabilities').select('availability_data').eq('id', availabilityId).eq('business_id', businessId).maybeSingle()
    if (!row) return { ok: false, error: 'Availability not found.' }
    const data = { ...(row.availability_data as any) }
    const specificBreaks = { ...(data.specificBreaks ?? {}) }
    if (breaks === null) delete specificBreaks[date]
    else specificBreaks[date] = breaks.map(b => ({ start: { hour: b.start!.hour, minute: b.start!.minute }, end: { hour: b.end!.hour, minute: b.end!.minute } }))
    data.specificBreaks = specificBreaks
    const { error } = await admin.from('availabilities').update({ availability_data: data }).eq('id', availabilityId).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/dashboard/appointments')
    return { ok: true }
}
