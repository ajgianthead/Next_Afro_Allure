// Bookable start times — the one place that turns a business's schedule and
// busy times into the times a client can pick. The booking page, reschedule
// page, server-side checks and the openings graphic all use it, so what a
// client is shown is exactly what the server accepts. Pure: runs in the
// browser and on the server.

import { DateTime } from 'luxon'
import type { AvailabilityData, TimeRange } from './utils'
import type { SlotRules } from './scheduling'

/** Half-open [start, end) in epoch ms. */
export interface Interval {
    start: number
    end: number
}

type Instant = string | Date | number
/** hold = a personal-calendar busy time: blocks the time like a break, isn't an appointment (no rest, not counted in limits). */
type Busy = { start: Instant; end: Instant; hold?: boolean }
type Schedule = Pick<AvailabilityData, 'week' | 'specificDates' | 'specificBreaks'> | null | undefined

/** Start times are offered every 15 minutes from the start of each free window. */
export const SLOT_STEP_MINUTES = 15

const MINUTE = 60_000

function toMs(t: Instant): number {
    if (typeof t === 'number') return t
    if (t instanceof Date) return t.getTime()
    return DateTime.fromISO(t, { setZone: true }).toMillis()
}

/** Specific dates are saved as "2026/11/02" by the editor; older data may use "2026-11-02". */
function specificDateRanges(schedule: NonNullable<Schedule>, day: DateTime): TimeRange[] | undefined {
    const dates = schedule.specificDates ?? {}
    return dates[day.toFormat('yyyy/MM/dd')] ?? dates[day.toISODate()!]
}

function mergeIntervals(list: Interval[]): Interval[] {
    const sorted = list.filter(i => i.end > i.start).sort((a, b) => a.start - b.start)
    const out: Interval[] = []
    for (const i of sorted) {
        const last = out[out.length - 1]
        if (last && i.start <= last.end) last.end = Math.max(last.end, i.end)
        else out.push({ ...i })
    }
    return out
}

/** One day of a schedule: its open hours and breaks (epoch ms), in the business's timezone. */
export interface DayPlan {
    /** "2026-11-02" in the business's timezone. */
    date: string
    dayStart: number
    open: Interval[]
    breaks: Interval[]
}

function rangesOn(day: DateTime, ranges: TimeRange[] | undefined): Interval[] {
    const out: Interval[] = []
    for (const r of ranges ?? []) {
        if (!r?.start || !r?.end) continue
        const start = day.set({ hour: r.start.hour, minute: r.start.minute }).toMillis()
        let end = day.set({ hour: r.end.hour, minute: r.end.minute }).toMillis()
        // "…to 12:00 AM" means midnight at the end of the day.
        if (end <= start && r.end.hour === 0 && r.end.minute === 0) end = day.plus({ days: 1 }).toMillis()
        if (end > start) out.push({ start, end })
    }
    return out
}

/**
 * Each day from `from` to `to` (plus a day either side), with its open hours
 * and breaks. A specific date replaces the weekly hours for that day (an
 * empty list means closed); specific-date breaks replace that weekday's breaks.
 */
export function dayPlans(schedule: Schedule, from: Instant, to: Instant, tz: string): DayPlan[] {
    if (!schedule?.week) return []
    const plans: DayPlan[] = []
    let day = DateTime.fromMillis(toMs(from), { zone: tz }).startOf('day').minus({ days: 1 })
    const lastDay = DateTime.fromMillis(toMs(to), { zone: tz }).startOf('day').plus({ days: 1 })
    while (day <= lastDay) {
        const weekDay = schedule.week[day.weekday - 1]
        const ranges = specificDateRanges(schedule, day) ?? (weekDay?.isChecked ? weekDay.timeRanges : [])
        const sb = schedule.specificBreaks ?? {}
        const breaks = sb[day.toFormat('yyyy/MM/dd')] ?? sb[day.toISODate()!] ?? weekDay?.breaks ?? []
        plans.push({ date: day.toISODate()!, dayStart: day.toMillis(), open: mergeIntervals(rangesOn(day, ranges)), breaks: mergeIntervals(rangesOn(day, breaks)) })
        day = day.plus({ days: 1 })
    }
    return plans
}

/**
 * Open hours between `from` and `to`, minus breaks, read in the business's
 * timezone. Whole windows are returned, even where they extend past
 * from/to, so start times line up the same whatever range is asked for.
 */
export function openWindows(schedule: Schedule, from: Instant, to: Instant, tz: string): Interval[] {
    const fromMs = toMs(from)
    const toMsVal = toMs(to)
    const windows: Interval[] = []
    for (const p of dayPlans(schedule, from, to, tz)) {
        for (const w of subtractBusy(p.open, p.breaks.map(b => ({ start: b.start, end: b.end })))) {
            if (w.end > fromMs - 86_400_000 && w.start < toMsVal + 86_400_000) windows.push(w)
        }
    }
    return mergeIntervals(windows)
}

/** `windows` minus every busy interval. */
export function subtractBusy(windows: Interval[], busy: Busy[]): Interval[] {
    const blocks = mergeIntervals(busy.map(b => ({ start: toMs(b.start), end: toMs(b.end) })))
    const out: Interval[] = []
    for (const w of windows) {
        let cursor = w.start
        for (const b of blocks) {
            if (b.end <= cursor || b.start >= w.end) continue
            if (b.start > cursor) out.push({ start: cursor, end: b.start })
            cursor = Math.max(cursor, b.end)
            if (cursor >= w.end) break
        }
        if (cursor < w.end) out.push({ start: cursor, end: w.end })
    }
    return out
}

/** Free time (open hours minus busy times) overlapping from..to. */
export function freeWindows(schedule: Schedule, busy: Busy[], from: Instant, to: Instant, tz: string): Interval[] {
    const fromMs = toMs(from)
    const toMsVal = toMs(to)
    return subtractBusy(openWindows(schedule, from, to, tz), busy).filter(w => w.end > fromMs && w.start < toMsVal)
}

export interface StartTimesOptions {
    schedule: Schedule
    busy: Busy[]
    from: Instant
    to: Instant
    /** The business's timezone — the one its hours are written in. */
    tz: string
    durationMinutes: number
    /** Nothing earlier than this is offered (default: now). */
    notBefore?: Instant
    stepMinutes?: number
    /**
     * Scheduling rules (scheduling.ts). Without them: every `stepMinutes`
     * where the service fits, as before. `busy` must then hold every
     * appointment of the days, weeks and months asked for (for the limits),
     * each ending after its rest time.
     */
    rules?: SlotRules
}

/** Every start time in from..to that clients can book, ascending (epoch ms). */
export function startTimes(opts: StartTimesOptions): number[] {
    // 0 minutes is allowed: the booking takes a start time and no space.
    const duration = Math.round(Number(opts.durationMinutes) * MINUTE)
    if (!(duration >= 0)) return []
    if (opts.rules) return ruledStartTimes(opts, duration, opts.rules)
    const step = (opts.stepMinutes ?? SLOT_STEP_MINUTES) * MINUTE
    const fromMs = toMs(opts.from)
    const toMsVal = toMs(opts.to)
    const earliest = Math.max(fromMs, opts.notBefore === undefined ? Date.now() : toMs(opts.notBefore))
    const out: number[] = []
    for (const w of freeWindows(opts.schedule, opts.busy, opts.from, opts.to, opts.tz)) {
        for (let t = w.start; t + duration <= w.end && t < w.end; t += step) {
            if (t >= earliest && t < toMsVal) out.push(t)
        }
    }
    return out
}

/** startTimes grouped by calendar day ("yyyy-MM-dd") in `displayZone`, as ISO strings in that zone. */
export function startTimesByDay(opts: StartTimesOptions & { displayZone: string }): Record<string, string[]> {
    const byDay: Record<string, string[]> = {}
    for (const t of startTimes(opts)) {
        const dt = DateTime.fromMillis(t, { zone: opts.displayZone })
        const key = dt.toISODate()!
        ;(byDay[key] ??= []).push(dt.toISO()!)
    }
    return byDay
}

/** Whether `start` is one of the start times offered for this schedule, busy list and duration. */
export function isBookableStart(opts: Omit<StartTimesOptions, 'from' | 'to'> & { start: Instant }): boolean {
    const start = toMs(opts.start)
    if (!Number.isFinite(start)) return false
    // The whole day: smart scheduling looks at what's around the time.
    const day = DateTime.fromMillis(start, { zone: opts.tz })
    return startTimes({ ...opts, from: day.startOf('day').toMillis(), to: day.endOf('day').toMillis() }).includes(start)
}

// ─── Scheduling rules ────────────────────────────────────────────────────────

type Edge = 'open' | 'close' | 'break' | 'appt'

/** Free time in one day, and what bounds it on each side. */
export interface Segment extends Interval {
    startEdge: Edge
    endEdge: Edge
}

/** A day's open hours cut by its breaks and the busy times. */
export function daySegments(plan: DayPlan, busy: Interval[]): Segment[] {
    const blockers = [
        ...plan.breaks.map(b => ({ ...b, edge: 'break' as Edge })),
        ...mergeIntervals(busy).map(b => ({ ...b, edge: 'appt' as Edge })),
    ].sort((a, b) => a.start - b.start)
    const out: Segment[] = []
    for (const w of plan.open) {
        let cursor = w.start
        let startEdge: Edge = 'open'
        for (const b of blockers) {
            if (b.end <= cursor || b.start >= w.end) continue
            if (b.start > cursor) out.push({ start: cursor, end: b.start, startEdge, endEdge: b.edge })
            if (b.end >= cursor) startEdge = b.edge
            cursor = Math.max(cursor, b.end)
            if (cursor >= w.end) break
        }
        if (cursor < w.end) out.push({ start: cursor, end: w.end, startEdge, endEdge: 'close' })
    }
    return out
}

function ruledStartTimes(opts: StartTimesOptions, duration: number, rules: SlotRules): number[] {
    const tz = opts.tz
    const fromMs = toMs(opts.from)
    const toMsVal = toMs(opts.to)
    const earliest = Math.max(fromMs, opts.notBefore === undefined ? Date.now() : toMs(opts.notBefore))
    const busy = opts.busy.filter(b => !b.hold).map(b => ({ start: toMs(b.start), end: toMs(b.end) })).filter(b => b.end > b.start)
    const holds = opts.busy.filter(b => b.hold).map(b => ({ start: toMs(b.start), end: toMs(b.end) })).filter(b => b.end > b.start)
    const durMin = duration / MINUTE
    const rest = rules.restAfterMinutes * MINUTE
    const step = Math.max(5, rules.stepMinutes) * MINUTE
    const minGap = Math.max(0, rules.minGapMinutes) * MINUTE

    // Appointments per day / week / month, for the limits.
    const count = (key: (d: DateTime) => string) => {
        const m = new Map<string, number>()
        for (const b of busy) { const k = key(DateTime.fromMillis(b.start, { zone: tz })); m.set(k, (m.get(k) ?? 0) + 1) }
        return m
    }
    const { day: dayLimit, week: weekLimit, month: monthLimit } = rules.limits
    const perDay = dayLimit ? count(d => d.toISODate()!) : null
    const perWeek = weekLimit ? count(d => d.toFormat("kkkk-'W'WW")) : null
    const perMonth = monthLimit ? count(d => d.toFormat('yyyy-MM')) : null

    // The longest rule this booking is over decides its start times.
    const longRule = rules.longRules.slice().sort((a, b) => b.overMinutes - a.overMinutes).find(r => durMin > r.overMinutes)

    const out = new Set<number>()
    for (const plan of dayPlans(opts.schedule, opts.from, opts.to, tz)) {
        if (!plan.open.length) continue
        const d = DateTime.fromMillis(plan.dayStart, { zone: tz })
        if (perDay && (perDay.get(plan.date) ?? 0) >= dayLimit!) continue
        if (perWeek && (perWeek.get(d.toFormat("kkkk-'W'WW")) ?? 0) >= weekLimit!) continue
        if (perMonth && (perMonth.get(d.toFormat('yyyy-MM')) ?? 0) >= monthLimit!) continue

        const at = (mins: number) => d.set({ hour: Math.floor(mins / 60), minute: mins % 60 }).toMillis()
        const localMin = (t: number) => { const x = DateTime.fromMillis(t, { zone: tz }); return x.hour * 60 + x.minute }
        const always = new Set(rules.mode === 'open' ? rules.alwaysOffer.map(at) : [])

        for (const seg of daySegments(holds.length ? { ...plan, breaks: [...plan.breaks, ...holds.filter(h => h.end > plan.dayStart && h.start < plan.dayStart + 2 * 86_400_000)] } : plan, busy)) {
            // Rest has to fit before the next appointment (not before a break or closing).
            const restNeed = seg.endEdge === 'appt' ? rest : 0
            const latest = seg.end - duration - restNeed
            if (latest < seg.start) continue
            const fits = (t: number) => {
                // A 0-minute booking still has to start before closing.
                if (t < seg.start || t > latest || t >= seg.end || t < earliest || t < fromMs || t >= toMsVal) return false
                const m = localMin(t)
                if (rules.finishBy !== null && m + durMin > rules.finishBy) return false
                if (rules.lastStart !== null && m > rules.lastStart) return false
                if (longRule && !longRule.startTimes.includes(m)) return false
                return true
            }

            if (rules.mode === 'fixed') {
                for (const m of rules.fixedTimes) { const t = at(m); if (fits(t)) out.add(t) }
                continue
            }

            const grid: number[] = []
            for (let t = seg.start; t <= latest; t += step) grid.push(t)
            for (const t of always) if (fits(t)) out.add(t)
            // A 0-minute booking can't leave a gap, so smart scheduling has nothing to do.
            if (!rules.smart || duration === 0) { for (const t of grid) if (fits(t)) out.add(t); continue }

            // Smart: a start may not leave a gap smaller than the smallest bookable option.
            // Time after the finish-by can't hold an appointment, so gaps are measured to it.
            const finishAt = rules.finishBy !== null ? at(rules.finishBy) : Infinity
            const usableEnd = Math.min(seg.end, finishAt)
            const endsAtFinish = usableEnd < seg.end
            const pastStart = seg.start < earliest
            const gapOk = (g: number) => g <= 0 || g >= minGap
            const flushFinish = endsAtFinish ? usableEnd - duration : latest
            const pool = [...grid, latest, flushFinish].filter(fits)
            const passing = pool.filter(t => (pastStart || gapOk(t - seg.start)) && gapOk(usableEnd - (t + duration + (endsAtFinish ? 0 : restNeed))))
            if (passing.length) { passing.forEach(t => out.add(t)); continue }

            // A gap can't be avoided: pack against appointments and breaks so the
            // leftover lands at the start or end of the day.
            const edges = [
                { t: seg.start, edge: seg.startEdge },
                { t: endsAtFinish ? flushFinish : latest, edge: endsAtFinish ? 'close' as Edge : seg.endEdge },
            ].filter(e => fits(e.t))
            const packed = edges.filter(e => e.edge === 'appt' || e.edge === 'break')
            for (const e of packed.length ? packed : edges) out.add(e.t)
        }
    }
    return [...out].sort((a, b) => a - b)
}

/**
 * For a time the business picks itself (manual bookings can go anywhere):
 * a soft warning if it's outside its hours, runs into a break or another
 * appointment, ends after the finish-by time, or leaves a gap too small to
 * book. Null when it's a clean fit.
 */
export function placementWarning(opts: {
    schedule: Schedule
    busy: Busy[]
    tz: string
    start: Instant
    durationMinutes: number
    rules: SlotRules
}): string | null {
    const start = toMs(opts.start)
    const end = start + Math.max(0, opts.durationMinutes) * MINUTE
    if (!Number.isFinite(start) || end <= start) return null
    const plan = dayPlans(opts.schedule, start, start, opts.tz).find(p => p.date === DateTime.fromMillis(start, { zone: opts.tz }).toISODate())
    if (!plan || !plan.open.some(w => start >= w.start && end <= w.end)) return 'This is outside your hours.'
    if (plan.breaks.some(b => b.start < end && b.end > start)) return 'This runs into a break.'
    if (opts.busy.some(b => b.hold && toMs(b.start) < end && toMs(b.end) > start)) return 'This is during a busy time on your personal calendar.'
    const busy = opts.busy.filter(b => !b.hold).map(b => ({ start: toMs(b.start), end: toMs(b.end) }))
    if (busy.some(b => b.start < end && b.end > start)) return 'This overlaps another appointment (or its rest time).'
    const local = DateTime.fromMillis(end, { zone: opts.tz })
    if (opts.rules.finishBy !== null && local.hour * 60 + local.minute > opts.rules.finishBy && local.toISODate() === plan.date) return 'This ends after your finish-by time.'
    if (opts.rules.mode !== 'open' || !opts.rules.smart || opts.rules.minGapMinutes <= 0) return null
    const seg = daySegments(plan, busy).find(s => start >= s.start && end <= s.end)
    if (!seg) return null
    const minGap = opts.rules.minGapMinutes * MINUTE
    const day = DateTime.fromMillis(plan.dayStart, { zone: opts.tz })
    const finishAt = opts.rules.finishBy !== null ? day.set({ hour: Math.floor(opts.rules.finishBy / 60), minute: opts.rules.finishBy % 60 }).toMillis() : Infinity
    const usableEnd = Math.min(seg.end, finishAt)
    const after = usableEnd - end - (usableEnd === seg.end && seg.endEdge === 'appt' ? opts.rules.restAfterMinutes * MINUTE : 0)
    const gaps = [start - seg.start, after].filter(g => g > 0 && g < minGap)
    if (!gaps.length) return null
    const mins = Math.round(Math.min(...gaps) / MINUTE)
    return `This leaves a ${mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60 ? `${mins % 60}m` : ''}`.trim() : `${mins}m`} gap that clients can’t book.`
}
