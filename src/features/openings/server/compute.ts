import 'server-only'

import { DateTime } from 'luxon'
import type { createAdminClient } from '@/app/utils/supabase/admin'
import { getBusinessTimezone } from '@/lib/businessTimezone'
import { getBusyIntervals } from '@/features/shared/appointments/busyIntervals'
import { Availability } from '@/features/availability/server/models/Availability'
import { startTimes } from '@/features/availability/slots'
import { bookableOptions, slotRules } from '@/features/availability/scheduling'
import { loadSlotSetupVia, restForService } from '@/features/availability/server/slotData'
import type { ServiceStarts } from '../openings'

/** The furthest ahead openings are worked out (the Month look reaches the end of next month). */
export const MAX_OPENING_DAYS = 62

export interface OpenTime {
    /** yyyy-mm-dd (business timezone) */
    date: string
    /** ISO start, business timezone */
    start: string
}

/** Everything needed to work out openings, loaded once for any number of services. */
async function loadOpeningData(supabase: ReturnType<typeof createAdminClient>, businessId: string) {
    const tz = await getBusinessTimezone(businessId)
    const [rows, busy, setup] = await Promise.all([
        Availability.fetch(supabase as any, businessId) as Promise<Availability[]>,
        getBusyIntervals(supabase, businessId),
        loadSlotSetupVia(supabase, businessId),
    ])
    return { tz, busy, setup, availabilities: (Array.isArray(rows) ? rows : []).map(a => a.toClient()) }
}
type OpeningData = Awaited<ReturnType<typeof loadOpeningData>>

/** Every time the booking page would offer for a service, from an hour from now to the end of the span. */
function startsFor(data: OpeningData, service: { id: string; length: unknown; availability: string | null }, span: number): { starts: number[]; minutes: number } {
    const { tz, busy, setup, availabilities } = data
    const own = setup.services.filter(s => s.id === service.id)
    const minutes = bookableOptions(own)[0]?.minutes ?? (Number(service.length) || 60)
    const availability = availabilities.find(a => a.id === service.availability)
    if (!availability) return { starts: [], minutes }
    const from = DateTime.now().setZone(tz).plus({ hours: 1 }).startOf('hour')
    const to = from.startOf('day').plus({ days: span }).endOf('day')
    const starts = startTimes({
        schedule: availability as any,
        busy,
        from: from.toISO()!,
        to: to.toISO()!,
        tz,
        durationMinutes: minutes,
        notBefore: from.toMillis(),
        rules: slotRules(setup.scheduling, { services: setup.services, restAfterMinutes: restForService(setup, service.id) }),
    })
    return { starts, minutes }
}

/** Every open start time of several services (all the business's, when `ids` is null), by day. */
export async function computeServiceStarts(
    supabase: ReturnType<typeof createAdminClient>,
    businessId: string,
    ids: string[] | null,
    days: number,
): Promise<{ services: ServiceStarts[]; timezone: string }> {
    const span = Math.min(Math.max(1, Math.round(days)), MAX_OPENING_DAYS)
    let query = supabase.from('services').select('id, name, length, availability').eq('business', businessId)
    if (ids) query = query.in('id', ids)
    const [{ data: rows, error }, data] = await Promise.all([query, loadOpeningData(supabase, businessId)])
    if (error) throw error
    const services = (rows ?? []).map(service => {
        const { starts, minutes } = startsFor(data, service as any, span)
        const byDay = new Map<string, number[]>()
        for (const t of starts) {
            const d = DateTime.fromMillis(t, { zone: data.tz })
            const date = d.toISODate()!
            byDay.set(date, [...(byDay.get(date) ?? []), d.hour * 60 + d.minute])
        }
        return { id: service.id as string, name: service.name as string, minutes, days: [...byDay.entries()].map(([date, s]) => ({ date, starts: s })) }
    })
    return { services, timezone: data.tz }
}

/**
 * Open start times for one service over the next `days` days, in the
 * business's timezone, using the same availability and busy-time rules as
 * the booking page. `perDay` caps the times listed per day.
 */
export async function computeOpenings(
    supabase: ReturnType<typeof createAdminClient>,
    businessId: string,
    serviceId: string,
    days: number,
    perDay = 4,
): Promise<{ times: OpenTime[]; timezone: string } | null> {
    const span = Math.min(Math.max(1, Math.round(days)), MAX_OPENING_DAYS)
    const { data: service } = await supabase
        .from('services').select('id, length, availability').eq('id', serviceId).eq('business', businessId).maybeSingle()
    if (!service) return null

    const data = await loadOpeningData(supabase, businessId)
    const { tz } = data
    const { starts, minutes } = startsFor(data, service as any, span)

    const times: OpenTime[] = []
    const perDayCount: Record<string, number> = {}
    // Times that don't overlap each other (at least an hour apart), so the list reads cleanly.
    let last = -Infinity
    const spacing = Math.max(minutes, 60) * 60_000
    for (const t of starts) {
        const d = DateTime.fromMillis(t, { zone: tz })
        const date = d.toISODate()!
        if ((perDayCount[date] ?? 0) >= perDay || t < last + spacing) continue
        last = t
        perDayCount[date] = (perDayCount[date] ?? 0) + 1
        times.push({ date, start: d.toISO()! })
    }
    return { times, timezone: tz }
}
