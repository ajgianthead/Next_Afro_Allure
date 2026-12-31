// Everything the slot engine needs about a business, loaded the same way for
// the booking page, the reschedule page and the server checks: its timezone,
// scheduling rules, services (for the smallest bookable option and rest
// times) and busy times. Busy times end after each appointment's rest, and
// cover whole weeks and months so day/week/month limits can be counted.
// Only start and end times leave this module for public pages.

import { DateTime } from 'luxon'
import { resolveTimezone } from '@/lib/timezone'
import { isBookableStart } from '../slots'
import { parseScheduling, restFor, slotRules, type BookableService, type SchedulingSettings } from '../scheduling'

/** A pg pool or pool client. */
export interface SqlRunner {
    query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>
}

export interface SlotSetup {
    tz: string
    scheduling: SchedulingSettings
    services: BookableService[]
}

export interface BusyTime {
    start: string
    end: string
    /** A busy time from the business's personal calendar (blocks, but isn't an appointment). */
    hold?: boolean
}

export async function loadSlotSetup(db: SqlRunner, businessId: string): Promise<SlotSetup> {
    const [{ rows: [biz] }, { rows: services }] = await Promise.all([
        db.query(
            `SELECT bu.account_settings, to_jsonb(bp) -> 'scheduling' AS scheduling
               FROM business_users bu
               LEFT JOIN business_policies bp ON bp.id::text = bu.booking_policies::text
              WHERE bu.business_id = $1`,
            [businessId]
        ),
        // Read through the row's JSON so this works before the rest_minutes migration runs.
        db.query(`SELECT id, name, length, style_options, (to_jsonb(s) ->> 'rest_minutes')::int AS rest_minutes FROM services s WHERE business = $1`, [businessId]),
    ])
    return {
        tz: resolveTimezone(biz?.account_settings?.timezone),
        scheduling: parseScheduling(biz?.scheduling),
        services: services.map(s => ({ id: s.id, name: s.name, length: Number(s.length) || 0, style_options: s.style_options, rest_minutes: s.rest_minutes })),
    }
}

/**
 * Appointments (not cancelled) from the start of the week/month holding
 * `from` to the end of the week/month holding `to`, each ending after its rest.
 */
export async function loadBusy(db: SqlRunner, businessId: string, opts: {
    from: string | number | Date
    to: string | number | Date
    tz: string
    defaultRestMinutes: number
    excludeAppointmentId?: string
}): Promise<BusyTime[]> {
    const from = DateTime.fromMillis(new Date(opts.from).getTime(), { zone: opts.tz })
    const to = DateTime.fromMillis(new Date(opts.to).getTime(), { zone: opts.tz })
    const lo = DateTime.min(from.startOf('month'), from.startOf('week')).minus({ days: 1 })
    const hi = DateTime.max(to.endOf('month'), to.endOf('week')).plus({ days: 1 })
    const { rows } = await db.query(
        `SELECT start, "end", (to_jsonb(a) ->> 'rest_minutes')::int AS rest_minutes FROM appointments a
          WHERE business = $1 AND status != 'CANCELLED' AND "end" > $2 AND start < $3
            AND ($4::text IS NULL OR id::text <> $4)`,
        [businessId, lo.toUTC().toISO(), hi.toUTC().toISO(), opts.excludeAppointmentId ?? null]
    )
    const appts: BusyTime[] = rows.map(r => {
        const rest = r.rest_minutes === null || r.rest_minutes === undefined ? opts.defaultRestMinutes : Number(r.rest_minutes)
        return { start: new Date(r.start).toISOString(), end: new Date(new Date(r.end).getTime() + rest * 60_000).toISOString() }
    })
    // Personal-calendar busy times (Calendar sync). Missing table = none.
    const holds = await db.query(
        `SELECT start, "end" FROM calendar_busy WHERE business_id = $1 AND "end" > $2 AND start < $3`,
        [businessId, lo.toUTC().toISO(), hi.toUTC().toISO()]
    ).then(r => r.rows, () => [] as any[])
    return [...appts, ...holds.map(h => ({ start: new Date(h.start).toISOString(), end: new Date(h.end).toISOString(), hold: true }))]
}

/** Rest after a new booking of this service. */
export function restForService(setup: SlotSetup, serviceId: string | null | undefined): number {
    return restFor(setup.scheduling, setup.services.find(s => s.id === serviceId))
}

/**
 * Server check: is `start` one of the times clients are offered for this
 * schedule, length and service, under the business's scheduling rules?
 */
export async function slotIsOpen(db: SqlRunner, opts: {
    businessId: string
    availability: any
    start: string
    durationMinutes: number
    serviceId?: string | null
    /** Rest after this booking; defaults to the service's (or the business's) rest. */
    restMinutes?: number
    /** The appointment being moved, so it doesn't block itself. */
    excludeAppointmentId?: string
}): Promise<boolean> {
    const start = DateTime.fromISO(opts.start, { setZone: true })
    if (!start.isValid || !opts.availability) return false
    const setup = await loadSlotSetup(db, opts.businessId)
    const busy = await loadBusy(db, opts.businessId, {
        from: start.toMillis(),
        to: start.plus({ minutes: opts.durationMinutes }).toMillis(),
        tz: setup.tz,
        defaultRestMinutes: setup.scheduling.restMinutes,
        excludeAppointmentId: opts.excludeAppointmentId,
    })
    return checkStart(setup, busy, opts)
}

function checkStart(setup: SlotSetup, busy: BusyTime[], opts: Parameters<typeof slotIsOpen>[1]): boolean {
    const rest = opts.restMinutes ?? restForService(setup, opts.serviceId)
    const rules = slotRules(setup.scheduling, { services: setup.services, restAfterMinutes: rest })
    const check = (r: typeof rules) => isBookableStart({ schedule: opts.availability, busy, tz: setup.tz, durationMinutes: opts.durationMinutes, start: opts.start, rules: r })
    // Smart scheduling decides what's offered; it never refuses a free time a
    // client already picked (someone else's booking may have changed the best
    // times while they were choosing). Every other rule is enforced.
    return check(rules) || (rules.mode === 'open' && rules.smart && check({ ...rules, smart: false }))
}

// ─── The same, over Supabase's HTTPS client ──────────────────────────────────
// For public pages (booking, reschedule) and the openings graphic: they don't
// need a transaction, and shouldn't depend on the direct Postgres connection.

type Admin = {
    from: (table: string) => any
}

export async function loadSlotSetupVia(admin: Admin, businessId: string): Promise<SlotSetup> {
    const { data: biz } = await admin.from('business_users').select('account_settings, booking_policies').eq('business_id', businessId).maybeSingle()
    const [{ data: policy }, { data: services }] = await Promise.all([
        biz?.booking_policies
            ? admin.from('business_policies').select('*').eq('id', biz.booking_policies).maybeSingle()
            : Promise.resolve({ data: null }),
        // '*' so this works before (and after) new service columns exist.
        admin.from('services').select('*').eq('business', businessId),
    ])
    return {
        tz: resolveTimezone(biz?.account_settings?.timezone),
        scheduling: parseScheduling(policy?.scheduling),
        services: ((services ?? []) as any[]).map(s => ({ id: s.id, name: s.name, length: Number(s.length) || 0, style_options: s.style_options, rest_minutes: s.rest_minutes ?? null })),
    }
}

export async function loadBusyVia(admin: Admin, businessId: string, opts: {
    from: string | number | Date
    to: string | number | Date
    tz: string
    defaultRestMinutes: number
    excludeAppointmentId?: string
}): Promise<BusyTime[]> {
    const from = DateTime.fromMillis(new Date(opts.from).getTime(), { zone: opts.tz })
    const to = DateTime.fromMillis(new Date(opts.to).getTime(), { zone: opts.tz })
    const lo = DateTime.min(from.startOf('month'), from.startOf('week')).minus({ days: 1 })
    const hi = DateTime.max(to.endOf('month'), to.endOf('week')).plus({ days: 1 })
    const query = (columns: string) => {
        let q = admin.from('appointments').select(columns)
            .eq('business', businessId)
            .neq('status', 'CANCELLED')
            .gt('end', lo.toUTC().toISO())
            .lt('start', hi.toUTC().toISO())
        if (opts.excludeAppointmentId) q = q.neq('id', opts.excludeAppointmentId)
        return q
    }
    let { data, error } = await query('start, end, rest_minutes')
    // Before the rest_minutes migration: everyone gets the default rest.
    if (error) ({ data, error } = await query('start, end'))
    if (error) throw new Error(error.message)
    const appts: BusyTime[] = ((data ?? []) as any[]).map(r => {
        const rest = r.rest_minutes === null || r.rest_minutes === undefined ? opts.defaultRestMinutes : Number(r.rest_minutes)
        return { start: new Date(r.start).toISOString(), end: new Date(new Date(r.end).getTime() + rest * 60_000).toISOString() }
    })
    // Personal-calendar busy times (Calendar sync). Missing table = none.
    const { data: holds } = await admin.from('calendar_busy').select('start, end')
        .eq('business_id', businessId).gt('end', lo.toUTC().toISO()).lt('start', hi.toUTC().toISO())
    return [...appts, ...((holds ?? []) as any[]).map(h => ({ start: new Date(h.start).toISOString(), end: new Date(h.end).toISOString(), hold: true }))]
}

/** slotIsOpen over Supabase's HTTPS client (no transaction needed). */
export async function slotIsOpenVia(admin: Admin, opts: Parameters<typeof slotIsOpen>[1]): Promise<boolean> {
    const start = DateTime.fromISO(opts.start, { setZone: true })
    if (!start.isValid || !opts.availability) return false
    const setup = await loadSlotSetupVia(admin, opts.businessId)
    const busy = await loadBusyVia(admin, opts.businessId, {
        from: start.toMillis(),
        to: start.plus({ minutes: opts.durationMinutes }).toMillis(),
        tz: setup.tz,
        defaultRestMinutes: setup.scheduling.restMinutes,
        excludeAppointmentId: opts.excludeAppointmentId,
    })
    return checkStart(setup, busy, opts)
}
