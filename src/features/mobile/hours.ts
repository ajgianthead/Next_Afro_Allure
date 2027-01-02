// Working hours for the companion app, in minutes from midnight. Pure: turns
// the saved schedule (src/features/availability) into what the app shows, and
// makes the app's changes to it without touching anything else in there.

import { DateTime } from 'luxon'
import type { AvailabilityData, TimeRange, WeekDay } from '@/features/availability/utils'

/** [start, end]; an end of 1440 is midnight at the end of the day. */
export type Span = [number, number]

const DAY = 1440
const MOST_BREAKS = 10

const toSpans = (ranges: TimeRange[] | undefined): Span[] => (ranges ?? []).flatMap(r => {
    if (!r?.start || !r?.end) return []
    const a = r.start.hour * 60 + r.start.minute, b = r.end.hour * 60 + r.end.minute
    return b > a ? [[a, b] as Span] : b === 0 && a > 0 ? [[a, DAY] as Span] : []
})
const toRange = ([a, b]: Span): TimeRange => ({ start: { hour: Math.floor(a / 60), minute: a % 60 }, end: { hour: Math.floor(b / 60) % 24, minute: b % 60 } })
/** The website's break editor has no midnight end, so a break stops a minute before. */
const toBreak = ([a, b]: Span) => toRange([a, Math.min(b, DAY - 1)])

/** Reads spans sent by the app: whole minutes, in order, each ending after it starts. Null when they aren't usable. */
export function readSpans(raw: unknown, most: number): Span[] | null {
    if (!Array.isArray(raw) || raw.length > most) return null
    const spans: Span[] = []
    for (const r of raw) {
        if (!Array.isArray(r) || r.length !== 2) return null
        const [a, b] = r
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b > DAY || b <= a) return null
        spans.push([a, b])
    }
    return spans.sort((x, y) => x[0] - y[0])
}
export const overlap = (spans: Span[]) => spans.some((s, i) => i > 0 && s[0] < spans[i - 1][1])

/** Dates are saved as "2026/11/02"; older data may use "2026-11-02". */
const keys = (date: string) => [date.replace(/-/g, '/'), date]
const pick = <T>(map: Record<string, T> | undefined, date: string) => keys(date).map(k => map?.[k]).find(v => v !== undefined)
const without = <T>(map: Record<string, T> | undefined, date: string) => Object.fromEntries(Object.entries(map ?? {}).filter(([k]) => !keys(date).includes(k))) as Record<string, T>
const weekday = (d: AvailabilityData, date: string): WeekDay | undefined => d.week?.[DateTime.fromISO(date).weekday - 1]

/** What the app shows for one schedule. Only changed dates from `today` on. */
export function hoursFor(d: AvailabilityData, today: string) {
    const dates = [...new Set([...Object.keys(d.specificDates ?? {}), ...Object.keys(d.specificBreaks ?? {})].map(k => k.replace(/\//g, '-')))]
    return {
        id: d.id,
        name: d.name || 'Hours',
        /** Monday first. */
        week: Array.from({ length: 7 }, (_, i) => {
            const day = d.week?.[i]
            return { working: !!day?.isChecked, hours: toSpans(day?.timeRanges), breaks: toSpans(day?.breaks) }
        }),
        dates: dates.filter(x => x >= today).sort().map(date => {
            const hours = pick(d.specificDates, date), breaks = pick(d.specificBreaks, date)
            return {
                date,
                /** Null: the usual hours. Empty: a day off. */
                hours: hours === undefined ? null : toSpans(hours),
                /** Null: the usual breaks. */
                breaks: breaks === undefined ? null : toSpans(breaks),
            }
        }),
    }
}

/** One weekday's hours and breaks, every week. Hours are kept when the day is turned off, for when it's back on. */
export function withDay(d: AvailabilityData, day: number, change: { working: boolean; hours: Span[]; breaks: Span[] }): AvailabilityData {
    const week = d.week.map((w, i) => (i !== day ? w : {
        ...w, isChecked: change.working, timeRanges: change.hours.length ? change.hours.map(toRange) : w.timeRanges, breaks: change.breaks.map(toBreak),
    }))
    return { ...d, week }
}

/** Closes a whole date, or adds a break to it on top of that day's usual ones. Null when it has too many. */
export function withBlock(d: AvailabilityData, date: string, span: Span | null): AvailabilityData | null {
    const [key] = keys(date)
    if (!span) return { ...d, specificDates: { ...without(d.specificDates, date), [key]: [] } }
    const now = pick(d.specificBreaks, date) ?? weekday(d, date)?.breaks ?? []
    if (toSpans(now).some(([a, b]) => a <= span[0] && b >= Math.min(span[1], DAY - 1))) return d
    if (now.length >= MOST_BREAKS) return null
    return { ...d, specificBreaks: { ...without(d.specificBreaks, date), [key]: [...now, toBreak(span)] } }
}

/** Puts a date back to the usual hours and breaks. */
export function withoutChanges(d: AvailabilityData, date: string): AvailabilityData {
    return { ...d, specificDates: without(d.specificDates, date), specificBreaks: without(d.specificBreaks, date) }
}
