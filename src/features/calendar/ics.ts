// iCalendar (.ics) in and out. Pure module, relative imports only: used by the
// app (feed, client add-to-calendar) and inside Trigger.dev (busy import).
//
// Out: a private feed of a business's appointments, and single-appointment
// files for clients. In: a business's personal calendar, reduced to busy
// start/end times (titles and details are never kept).

import { DateTime, Duration } from 'luxon'

// ─── Writing ─────────────────────────────────────────────────────────────────

export interface IcsEvent {
    uid: string
    start: string | Date
    end: string | Date
    summary: string
    description?: string
    location?: string
    url?: string
    /** CANCELLED removes it from calendars that already have it. */
    status?: 'CONFIRMED' | 'TENTATIVE' | 'CANCELLED'
}

/** Text values: backslash, semicolon, comma and newlines escaped. */
export function escapeText(s: string): string {
    return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Lines longer than 75 octets are folded (continuation lines start with a space). */
export function foldLine(line: string): string {
    const bytes = new TextEncoder()
    if (bytes.encode(line).length <= 75) return line
    const out: string[] = []
    let cur = ''
    for (const ch of line) {
        const limit = out.length ? 74 : 75
        if (bytes.encode(cur + ch).length > limit) { out.push(cur); cur = ch } else cur += ch
    }
    if (cur) out.push(cur)
    return out.join('\r\n ')
}

/** 20270105T140000Z */
export function icsUtc(d: string | Date): string {
    return DateTime.fromJSDate(typeof d === 'string' ? new Date(d) : d).toUTC().toFormat("yyyyLLdd'T'HHmmss'Z'")
}

export function buildCalendar(opts: { name: string; events: IcsEvent[]; refreshMinutes?: number; method?: 'PUBLISH' }): string {
    const now = icsUtc(new Date())
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//AfroAllure//Bookings//EN',
        'CALSCALE:GREGORIAN',
        `METHOD:${opts.method ?? 'PUBLISH'}`,
        `X-WR-CALNAME:${escapeText(opts.name)}`,
        ...(opts.refreshMinutes ? [`REFRESH-INTERVAL;VALUE=DURATION:PT${opts.refreshMinutes}M`, `X-PUBLISHED-TTL:PT${opts.refreshMinutes}M`] : []),
    ]
    for (const e of opts.events) {
        lines.push(
            'BEGIN:VEVENT',
            `UID:${e.uid}`,
            `DTSTAMP:${now}`,
            `DTSTART:${icsUtc(e.start)}`,
            `DTEND:${icsUtc(e.end)}`,
            `SUMMARY:${escapeText(e.summary)}`,
            ...(e.description ? [`DESCRIPTION:${escapeText(e.description)}`] : []),
            ...(e.location ? [`LOCATION:${escapeText(e.location)}`] : []),
            ...(e.url ? [`URL:${e.url}`] : []),
            `STATUS:${e.status ?? 'CONFIRMED'}`,
            'END:VEVENT',
        )
    }
    lines.push('END:VCALENDAR')
    return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** "Add to Google Calendar" link for one appointment. */
export function googleCalendarUrl(e: { title: string; start: string | Date; end: string | Date; details?: string; location?: string }): string {
    const p = new URLSearchParams({
        action: 'TEMPLATE',
        text: e.title,
        dates: `${icsUtc(e.start)}/${icsUtc(e.end)}`,
        ...(e.details ? { details: e.details } : {}),
        ...(e.location ? { location: e.location } : {}),
    })
    return `https://calendar.google.com/calendar/render?${p.toString()}`
}

// ─── Reading busy times ──────────────────────────────────────────────────────

export interface BusyBlock { start: string; end: string }

interface Prop { name: string; params: Record<string, string>; value: string }

// Outlook writes Windows zone names.
const WINDOWS_ZONES: Record<string, string> = {
    'eastern standard time': 'America/New_York',
    'central standard time': 'America/Chicago',
    'mountain standard time': 'America/Denver',
    'us mountain standard time': 'America/Phoenix',
    'pacific standard time': 'America/Los_Angeles',
    'alaskan standard time': 'America/Anchorage',
    'hawaiian standard time': 'Pacific/Honolulu',
    'atlantic standard time': 'America/Halifax',
    'gmt standard time': 'Europe/London',
    'greenwich standard time': 'Atlantic/Reykjavik',
    'w. europe standard time': 'Europe/Berlin',
    'romance standard time': 'Europe/Paris',
    'utc': 'UTC',
}

function zoneFor(tzid: string | undefined, fallback: string): string {
    if (!tzid) return fallback
    const clean = tzid.replace(/^"|"$/g, '').replace(/^\/[^/]*\/[^/]*\//, '') // "/mozilla.org/20050126_1/America/New_York"
    if (DateTime.now().setZone(clean).isValid) return clean
    return WINDOWS_ZONES[clean.toLowerCase()] ?? fallback
}

function unfold(text: string): string[] {
    return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

function parseProp(line: string): Prop | null {
    let inQuote = false
    let colon = -1
    for (let i = 0; i < line.length; i++) {
        const c = line[i]
        if (c === '"') inQuote = !inQuote
        else if (c === ':' && !inQuote) { colon = i; break }
    }
    if (colon < 0) return null
    const [name, ...rawParams] = line.slice(0, colon).split(';')
    const params: Record<string, string> = {}
    for (const p of rawParams) {
        const eq = p.indexOf('=')
        if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1)
    }
    return { name: name.toUpperCase(), params, value: line.slice(colon + 1) }
}

interface ParsedTime { dt: DateTime; allDay: boolean }

function parseTime(value: string, params: Record<string, string>, fallbackZone: string): ParsedTime | null {
    const v = value.trim()
    if (params.VALUE === 'DATE' || /^\d{8}$/.test(v)) {
        const dt = DateTime.fromFormat(v.slice(0, 8), 'yyyyLLdd', { zone: fallbackZone })
        return dt.isValid ? { dt, allDay: true } : null
    }
    const m = /^(\d{8}T\d{6})(Z?)$/.exec(v)
    if (!m) return null
    const zone = m[2] ? 'UTC' : zoneFor(params.TZID, fallbackZone)
    const dt = DateTime.fromFormat(m[1], "yyyyLLdd'T'HHmmss", { zone })
    return dt.isValid ? { dt, allDay: false } : null
}

interface RawEvent {
    uid: string
    start: ParsedTime
    end: DateTime
    rrule?: string
    exdates: number[]
    recurrenceId?: number
    cancelled: boolean
    free: boolean
}

const WEEKDAYS: Record<string, number> = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 }
const MAX_INSTANCES = 5000

/** Start times of a recurring event that fall before `to` (local wall clock kept across DST). */
export function expandRule(start: DateTime, rule: string, to: DateTime, fallbackZone: string): DateTime[] {
    const r: Record<string, string> = {}
    for (const part of rule.split(';')) { const [k, v] = part.split('='); if (k && v) r[k.toUpperCase()] = v }
    const freq = r.FREQ
    const interval = Math.max(1, parseInt(r.INTERVAL ?? '1', 10) || 1)
    const count = r.COUNT ? parseInt(r.COUNT, 10) : Infinity
    let until = to
    if (r.UNTIL) {
        const u = parseTime(r.UNTIL, {}, start.zoneName ?? fallbackZone)
        if (u) until = DateTime.min(to, u.allDay ? u.dt.endOf('day') : u.dt)
    }
    const byDay = (r.BYDAY ?? '').split(',').filter(Boolean).map(s => {
        const m = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(s.trim().toUpperCase())
        return m ? { n: m[1] ? parseInt(m[1], 10) : 0, wd: WEEKDAYS[m[2]] } : null
    }).filter((x): x is { n: number; wd: number } => !!x)
    const byMonthDay = (r.BYMONTHDAY ?? '').split(',').map(s => parseInt(s, 10)).filter(n => Number.isFinite(n) && n !== 0)
    const at = (d: DateTime) => d.set({ hour: start.hour, minute: start.minute, second: start.second })

    const out: DateTime[] = []
    let produced = 0
    const push = (d: DateTime) => {
        if (d < start || d > until || produced >= count) return false
        produced++
        out.push(d)
        return true
    }
    const done = () => produced >= count || out.length >= MAX_INSTANCES

    if (freq === 'DAILY') {
        for (let i = 0, d = start; d <= until && !done(); i++, d = start.plus({ days: i * interval })) {
            if (byDay.length && !byDay.some(b => b.wd === d.weekday)) continue
            push(d)
        }
    } else if (freq === 'WEEKLY') {
        const days = byDay.length ? [...new Set(byDay.map(b => b.wd))].sort() : [start.weekday]
        const week0 = start.startOf('week')
        for (let w = 0; !done(); w += interval) {
            const week = week0.plus({ weeks: w })
            if (at(week) > until) break
            for (const wd of days) { if (done()) break; push(at(week.set({ weekday: wd as 1 })) ) }
        }
    } else if (freq === 'MONTHLY') {
        const month0 = start.startOf('month')
        for (let mi = 0; !done(); mi += interval) {
            const month = month0.plus({ months: mi })
            if (at(month) > until) break
            const dates: DateTime[] = []
            if (byDay.length) {
                for (const b of byDay) {
                    const all: DateTime[] = []
                    for (let d = month; d.month === month.month; d = d.plus({ days: 1 })) if (d.weekday === b.wd) all.push(d)
                    if (b.n === 0) dates.push(...all)
                    else { const pick = b.n > 0 ? all[b.n - 1] : all[all.length + b.n]; if (pick) dates.push(pick) }
                }
            } else {
                for (const md of byMonthDay.length ? byMonthDay : [start.day]) {
                    const day = md > 0 ? md : month.daysInMonth! + md + 1
                    if (day >= 1 && day <= month.daysInMonth!) dates.push(month.set({ day }))
                }
            }
            for (const d of dates.sort((a, b) => a.toMillis() - b.toMillis())) { if (done()) break; push(at(d)) }
        }
    } else if (freq === 'YEARLY') {
        for (let y = 0; !done(); y += interval) {
            const d = start.plus({ years: y })
            if (d > until) break
            if (d.month === start.month && d.day === start.day) push(d)
        }
    } else {
        push(start)
    }
    return out
}

/**
 * The busy times in a calendar between `from` and `to`, merged. Events marked
 * free (TRANSP:TRANSPARENT) or cancelled don't count. Floating times and
 * all-day events are in `zone` (the business's timezone).
 */
export function parseBusy(text: string, opts: { from: Date; to: Date; zone: string }): BusyBlock[] {
    const lines = unfold(text)
    const events: RawEvent[] = []
    let cur: Partial<RawEvent> & { endProp?: Prop; durationProp?: string; startProp?: Prop } | null = null
    let depth = 0 // skip VALARM and other nested components
    for (const line of lines) {
        const upper = line.toUpperCase()
        if (upper === 'BEGIN:VEVENT') { cur = { exdates: [], cancelled: false, free: false, uid: '' }; depth = 0; continue }
        if (!cur) continue
        if (upper.startsWith('BEGIN:')) { depth++; continue }
        if (upper.startsWith('END:') && depth > 0) { depth--; continue }
        if (depth > 0) continue
        if (upper === 'END:VEVENT') {
            const start = cur.startProp ? parseTime(cur.startProp.value, cur.startProp.params, opts.zone) : null
            if (start) {
                let end: DateTime | null = null
                if (cur.endProp) end = parseTime(cur.endProp.value, cur.endProp.params, opts.zone)?.dt ?? null
                else if (cur.durationProp) { const d = Duration.fromISO(cur.durationProp.trim()); if (d.isValid) end = start.dt.plus(d) }
                if (!end) end = start.allDay ? start.dt.plus({ days: 1 }) : start.dt
                events.push({ uid: cur.uid ?? '', start, end, rrule: cur.rrule, exdates: cur.exdates ?? [], recurrenceId: cur.recurrenceId, cancelled: !!cur.cancelled, free: !!cur.free })
            }
            cur = null
            continue
        }
        const p = parseProp(line)
        if (!p) continue
        switch (p.name) {
            case 'UID': cur.uid = p.value; break
            case 'DTSTART': cur.startProp = p; break
            case 'DTEND': cur.endProp = p; break
            case 'DURATION': cur.durationProp = p.value; break
            case 'RRULE': cur.rrule = p.value; break
            case 'EXDATE':
                for (const v of p.value.split(',')) { const t = parseTime(v, p.params, opts.zone); if (t) cur.exdates!.push(t.dt.toMillis()) }
                break
            case 'RECURRENCE-ID': { const t = parseTime(p.value, p.params, opts.zone); if (t) cur.recurrenceId = t.dt.toMillis(); break }
            case 'STATUS': cur.cancelled = p.value.trim().toUpperCase() === 'CANCELLED'; break
            case 'TRANSP': cur.free = p.value.trim().toUpperCase() === 'TRANSPARENT'; break
        }
    }

    const fromMs = opts.from.getTime()
    const toMs = opts.to.getTime()
    const to = DateTime.fromMillis(toMs)
    // Moved or cancelled single instances of a recurring event.
    const overridden = new Set(events.filter(e => e.recurrenceId !== undefined).map(e => `${e.uid}|${e.recurrenceId}`))
    const blocks: { start: number; end: number }[] = []
    for (const e of events) {
        const length = e.end.toMillis() - e.start.dt.toMillis()
        const starts = e.rrule && e.recurrenceId === undefined ? expandRule(e.start.dt, e.rrule, to, opts.zone) : [e.start.dt]
        if (e.cancelled || e.free || length <= 0) continue
        for (const s of starts) {
            const ms = s.toMillis()
            if (e.rrule && e.recurrenceId === undefined && (e.exdates.includes(ms) || overridden.has(`${e.uid}|${ms}`))) continue
            // Keep the wall-clock length for all-day events across DST.
            const end = e.start.allDay ? s.plus(Duration.fromMillis(length).shiftTo('days')).toMillis() : ms + length
            if (end > fromMs && ms < toMs) blocks.push({ start: Math.max(ms, fromMs), end: Math.min(end, toMs) })
            if (blocks.length > MAX_INSTANCES) break
        }
    }
    blocks.sort((a, b) => a.start - b.start)
    const merged: { start: number; end: number }[] = []
    for (const b of blocks) {
        const last = merged[merged.length - 1]
        if (last && b.start <= last.end) last.end = Math.max(last.end, b.end)
        else merged.push({ ...b })
    }
    return merged.map(b => ({ start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() }))
}
