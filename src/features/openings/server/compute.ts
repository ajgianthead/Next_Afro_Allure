import 'server-only'

import { DateTime } from 'luxon'
import type { createAdminClient } from '@/app/utils/supabase/admin'
import { getBusinessTimezone } from '@/lib/businessTimezone'
import { getBusyIntervals } from '@/features/shared/appointments/busyIntervals'
import { Availability } from '@/features/availability/server/models/Availability'
import { startTimes } from '@/features/availability/slots'
import { bookableOptions, slotRules } from '@/features/availability/scheduling'
import { loadSlotSetup, restForService } from '@/features/availability/server/slotData'
import pool from '@/app/utils/dbPool'

/** The furthest ahead openings are worked out (the Month look reaches the end of next month). */
export const MAX_OPENING_DAYS = 62

export interface OpenTime {
    /** yyyy-mm-dd (business timezone) */
    date: string
    /** ISO start, business timezone */
    start: string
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

    const tz = await getBusinessTimezone(businessId)
    const availabilities = (await Availability.fetch(supabase as any, businessId)) as Availability[]
    const availability = (Array.isArray(availabilities) ? availabilities : []).map(a => a.toClient()).find(a => a.id === service.availability)
    if (!availability) return { times: [], timezone: tz }

    // From an hour from now (no one can book the next few minutes) to the end of the span.
    const from = DateTime.now().setZone(tz).plus({ hours: 1 }).startOf('hour')
    const to = from.startOf('day').plus({ days: span }).endOf('day')
    const busy = await getBusyIntervals(supabase, businessId)
    // The same times the booking page offers (scheduling rules, breaks, rest,
    // limits), for this service's shortest size/length.
    const setup = await loadSlotSetup(pool, businessId)
    const own = setup.services.filter(s => s.id === service.id)
    const minutes = bookableOptions(own)[0]?.minutes ?? (Number(service.length) || 60)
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
