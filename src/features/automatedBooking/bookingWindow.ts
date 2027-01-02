// When clients can book (Booking settings → When clients can book). Pure:
// the booking calendar, the server's booking check, the settings screen and
// the release task all use it, so they always agree. All dates are in the
// business's time zone.
//
//   rolling  up to N days / weeks / months from today (the book-ahead value)
//   monthly  bookings open a month at a time: on day D at time T, the month(s)
//            after it open (e.g. on the 15th at 9 AM, all of next month)
//   until    open through a date the business picks, moved by hand

import { DateTime } from 'luxon'

export type BookingWindow =
    | { mode: 'rolling' }
    | { mode: 'monthly'; day: number; time: string; months: number }
    | { mode: 'until'; date: string }

export const DEFAULT_WINDOW: BookingWindow = { mode: 'rolling' }
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** A saved window (business_policies.booking_window), checked; anything unknown is rolling. */
export function parseBookingWindow(raw: unknown): BookingWindow {
    const w = raw as Record<string, unknown> | null
    if (!w || typeof w !== 'object') return DEFAULT_WINDOW
    if (w.mode === 'monthly') {
        const day = Math.round(Number(w.day))
        const months = Math.round(Number(w.months))
        const time = typeof w.time === 'string' && TIME.test(w.time) ? w.time : '09:00'
        if (day >= 1 && day <= 28) return { mode: 'monthly', day, time, months: months >= 1 && months <= 3 ? months : 1 }
    }
    if (w.mode === 'until' && typeof w.date === 'string' && DATE.test(w.date) && DateTime.fromISO(w.date).isValid) {
        return { mode: 'until', date: w.date }
    }
    return DEFAULT_WINDOW
}

/** A problem with a window the business is saving, or null. */
export function bookingWindowProblem(w: BookingWindow, todayISO: string): string | null {
    if (w.mode === 'monthly') {
        if (!(w.day >= 1 && w.day <= 28)) return 'Pick a release day from the 1st to the 28th (every month has those).'
        if (!TIME.test(w.time)) return 'Pick the time bookings open.'
        if (!(w.months >= 1 && w.months <= 3)) return 'Open 1, 2 or 3 months at a time.'
    }
    if (w.mode === 'until' && !(DATE.test(w.date) && w.date >= todayISO)) return 'Pick a date from today on.'
    return null
}

export interface WindowState {
    /** The last moment a booking can start (end of that day); null when nothing is open. */
    lastDay: DateTime | null
    /** The next time more dates open (monthly), with what it opens. */
    nextRelease: { at: DateTime; opensThrough: DateTime; label: string } | null
}

/** "1 month" / "6 weeks" / "28 days" as a luxon duration (anything else: 1 month). */
function aheadDuration(value: string | null | undefined): Record<string, number> {
    const [amount, unit] = (value ?? '1 month').split(' ')
    const n = Number(amount) || 1
    return unit?.startsWith('week') ? { weeks: n } : unit?.startsWith('day') ? { days: n } : { months: n }
}

/** The release moment in `month` (any date in it). */
const releaseIn = (month: DateTime, w: Extract<BookingWindow, { mode: 'monthly' }>) => {
    const [h, m] = w.time.split(':').map(Number)
    return month.set({ day: w.day, hour: h, minute: m, second: 0, millisecond: 0 })
}

/** Months a release opens, by name: "March", or "March and April". */
function monthsLabel(release: DateTime, months: number): string {
    const names = Array.from({ length: months }, (_, i) => release.plus({ months: i + 1 }).toFormat('LLLL'))
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]
}

/**
 * What's bookable right now. `now` must be in the business's time zone
 * (DateTime.now().setZone(tz)); dates come back in the same zone.
 */
export function windowState(w: BookingWindow, bookAhead: string | null | undefined, now: DateTime): WindowState {
    if (w.mode === 'until') {
        const last = DateTime.fromISO(w.date, { zone: now.zone }).endOf('day')
        return { lastDay: last >= now ? last : null, nextRelease: null }
    }
    if (w.mode === 'monthly') {
        const thisMonths = releaseIn(now.startOf('month'), w)
        // The most recent release; before this month's, it was last month's.
        const last = now >= thisMonths ? thisMonths : releaseIn(now.startOf('month').minus({ months: 1 }), w)
        const next = releaseIn(last.startOf('month').plus({ months: 1 }), w)
        return {
            lastDay: last.startOf('month').plus({ months: w.months }).endOf('month'),
            nextRelease: {
                at: next,
                opensThrough: next.startOf('month').plus({ months: w.months }).endOf('month'),
                label: monthsLabel(next, w.months),
            },
        }
    }
    return { lastDay: now.startOf('day').plus(aheadDuration(bookAhead)).endOf('day'), nextRelease: null }
}

/** "2 months" → { value: 2, unit: 'month' }, for editing. Anything unreadable becomes 1 month. */
export function bookAheadParts(bookAhead: string | null | undefined): { value: number; unit: 'month' | 'week' | 'day' } {
    const m = /^(\d+) (month|week|day)s?$/.exec(String(bookAhead ?? '').trim())
    return m && Number(m[1]) > 0 ? { value: Number(m[1]), unit: m[2] as 'month' | 'week' | 'day' } : { value: 1, unit: 'month' }
}

/** Whether a booking may start at `startISO` now (not in the past, not past the window). */
export function isWithinWindow(startISO: string, w: BookingWindow, bookAhead: string | null | undefined, now: DateTime): boolean {
    const start = DateTime.fromISO(startISO, { setZone: true })
    if (!start.isValid || start < now) return false
    const { lastDay } = windowState(w, bookAhead, now)
    return !!lastDay && start <= lastDay
}

/** "March opens Friday, Feb 15 at 9 AM", for the booking page and the settings preview. */
export function releaseSentence(next: NonNullable<WindowState['nextRelease']>): string {
    return `${next.label} ${next.label.includes(' and ') ? 'open' : 'opens'} ${next.at.toFormat('cccc, LLL d')} at ${next.at.toFormat(next.at.minute ? 'h:mm a' : 'h a')}`
}
