import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { bookAheadParts, bookingWindowProblem, isWithinWindow, parseBookingWindow, releaseSentence, windowState, type BookingWindow } from './bookingWindow'

const TZ = 'America/New_York'
const at = (iso: string, zone = TZ) => DateTime.fromISO(iso, { zone })
const monthly = (day: number, time = '09:00', months = 1): BookingWindow => ({ mode: 'monthly', day, time, months })

describe('rolling window (the book-ahead value)', () => {
    it('opens through today plus the value, to the end of that day', () => {
        const s = windowState({ mode: 'rolling' }, '1 month', at('2027-01-31T10:00'))
        expect(s.lastDay!.toISO()).toBe(at('2027-02-28T23:59:59.999').toISO())
        expect(windowState({ mode: 'rolling' }, '6 weeks', at('2027-01-01T10:00')).lastDay!.toISODate()).toBe('2027-02-12')
        expect(windowState({ mode: 'rolling' }, '28 days', at('2027-01-01T10:00')).lastDay!.toISODate()).toBe('2027-01-29')
        expect(s.nextRelease).toBeNull()
    })
    it('falls back to a month for a missing or odd value', () => {
        expect(windowState({ mode: 'rolling' }, null, at('2027-03-10T10:00')).lastDay!.toISODate()).toBe('2027-04-10')
    })
})

describe('a month at a time', () => {
    const w = monthly(15, '09:00', 1)
    it('before the release, only this month is open; it opens next month at the release moment', () => {
        const s = windowState(w, null, at('2027-02-15T08:59'))
        expect(s.lastDay!.toISODate()).toBe('2027-02-28')
        expect(s.nextRelease!.at.toISO()).toBe(at('2027-02-15T09:00').toISO())
        expect(s.nextRelease!.label).toBe('March')
        expect(s.nextRelease!.opensThrough.toISODate()).toBe('2027-03-31')
    })
    it('at the release moment next month opens, and the next release is a month later', () => {
        const s = windowState(w, null, at('2027-02-15T09:00'))
        expect(s.lastDay!.toISODate()).toBe('2027-03-31')
        expect(s.nextRelease!.at.toISODate()).toBe('2027-03-15')
        expect(s.nextRelease!.label).toBe('April')
    })
    it('early in the month, last month’s release still holds', () => {
        const s = windowState(w, null, at('2027-03-02T12:00'))
        expect(s.lastDay!.toISODate()).toBe('2027-03-31')
        expect(s.nextRelease!.at.toISODate()).toBe('2027-03-15')
    })
    it('crosses the year', () => {
        const s = windowState(monthly(20), null, at('2027-12-25T12:00'))
        expect(s.lastDay!.toISODate()).toBe('2028-01-31')
        expect(s.nextRelease!.at.toISODate()).toBe('2028-01-20')
        expect(s.nextRelease!.label).toBe('February')
    })
    it('can open two months at a time', () => {
        const s = windowState(monthly(1, '10:30', 2), null, at('2027-05-01T10:30'))
        expect(s.lastDay!.toISODate()).toBe('2027-07-31')
        expect(s.nextRelease!.label).toBe('July and August')
        expect(releaseSentence(s.nextRelease!)).toBe('July and August open Tuesday, Jun 1 at 10:30 AM')
    })
    it('releases at the business’s local time across daylight saving', () => {
        const s = windowState(monthly(15), null, at('2027-03-01T12:00'))
        // March 15 2027 is after the US switch to daylight time: 9 AM local is 13:00 UTC.
        expect(s.nextRelease!.at.toUTC().toFormat('HH:mm')).toBe('13:00')
        const winter = windowState(monthly(15), null, at('2027-01-01T12:00'))
        expect(winter.nextRelease!.at.toUTC().toFormat('HH:mm')).toBe('14:00')
    })
    it('reads the sentence for the booking page', () => {
        expect(releaseSentence(windowState(w, null, at('2027-02-01T08:00')).nextRelease!)).toBe('March opens Monday, Feb 15 at 9 AM')
    })
})

describe('open through a date', () => {
    it('is open through the end of that day, and closed once it has passed', () => {
        expect(windowState({ mode: 'until', date: '2027-04-30' }, null, at('2027-04-01T10:00')).lastDay!.toISODate()).toBe('2027-04-30')
        expect(windowState({ mode: 'until', date: '2027-04-30' }, null, at('2027-05-01T00:00')).lastDay).toBeNull()
    })
})

describe('the booking check', () => {
    const now = at('2027-02-10T12:00')
    const w = monthly(15)
    it('allows times inside the window and refuses the past and past the window', () => {
        expect(isWithinWindow('2027-02-28T16:00:00-05:00', w, null, now)).toBe(true)
        expect(isWithinWindow('2027-03-01T10:00:00-05:00', w, null, now)).toBe(false)
        expect(isWithinWindow('2027-02-10T11:00:00-05:00', w, null, now)).toBe(false)
        expect(isWithinWindow('not a date', w, null, now)).toBe(false)
    })
    it('compares in the business’s zone whatever zone the time was sent in', () => {
        // 11:30 PM Feb 28 in New York is already March 1 in UTC: still bookable.
        expect(isWithinWindow('2027-03-01T04:30:00Z', w, null, now)).toBe(true)
        expect(isWithinWindow('2027-03-01T05:30:00Z', w, null, now)).toBe(false)
    })
})

describe('saved values', () => {
    it('reads saved windows and falls back to rolling', () => {
        expect(parseBookingWindow(null)).toEqual({ mode: 'rolling' })
        expect(parseBookingWindow({ mode: 'monthly', day: 31, time: '09:00', months: 1 })).toEqual({ mode: 'rolling' })
        expect(parseBookingWindow({ mode: 'monthly', day: '15', time: 'bad', months: 9 })).toEqual({ mode: 'monthly', day: 15, time: '09:00', months: 1 })
        expect(parseBookingWindow({ mode: 'until', date: '2027-02-30' })).toEqual({ mode: 'rolling' })
    })
    it('explains problems before saving', () => {
        expect(bookingWindowProblem({ mode: 'until', date: '2027-01-01' }, '2027-02-01')).toMatch(/today/)
        expect(bookingWindowProblem(monthly(15), '2027-02-01')).toBeNull()
    })
})

describe('bookAheadParts', () => {
    it('reads every form that gets saved, and recovers a broken one', () => {
        expect(bookAheadParts('2 months')).toEqual({ value: 2, unit: 'month' })
        expect(bookAheadParts('1 month')).toEqual({ value: 1, unit: 'month' })
        expect(bookAheadParts('6 weeks')).toEqual({ value: 6, unit: 'week' })
        expect(bookAheadParts('28 day')).toEqual({ value: 28, unit: 'day' })
        expect(bookAheadParts('4 null')).toEqual({ value: 1, unit: 'month' })
        expect(bookAheadParts(null)).toEqual({ value: 1, unit: 'month' })
    })
})
