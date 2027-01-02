import { describe, expect, it } from 'vitest'
import { openWindows } from '@/features/availability/slots'
import { createDefaultAvailability, type AvailabilityData } from '@/features/availability/utils'
import { hoursFor, overlap, readSpans, withBlock, withDay, withoutChanges, type Span } from './hours'

const lunch = { start: { hour: 12, minute: 0 }, end: { hour: 13, minute: 0 } }
const base = (): AvailabilityData => {
    const d = createDefaultAvailability()
    d.week[0].breaks = [lunch]
    return d
}
// 2027-01-04 is a Monday. What clients could book, as "HH:mm-HH:mm".
const open = (d: AvailabilityData, date = '2027-01-04') => openWindows(d, `${date}T00:00:00Z`, `${date}T23:59:00Z`, 'UTC')
    .map(w => [new Date(w.start).toISOString(), new Date(w.end).toISOString()]).filter(([a]) => a.startsWith(date)).map(([a, b]) => `${a.slice(11, 16)}-${b.slice(11, 16)}`)

describe('working hours in the app', () => {
    it('reads only usable times', () => {
        expect(readSpans([[600, 720], [540, 560]], 5)).toEqual([[540, 560], [600, 720]])
        for (const bad of [null, [[1, 1]], [[700, 600]], [[0, 1441]], [[1.5, 3]], [['9', 10]], [[1, 2], [3, 4]]]) expect(readSpans(bad, 1)).toBeNull()
        expect(overlap([[540, 600], [590, 700]])).toBe(true)
        expect(overlap([[540, 600], [600, 700]])).toBe(false)
    })

    it('blocking part of a day keeps that day’s usual break, and clients can’t book it', () => {
        const d = withBlock(base(), '2027-01-04', [14 * 60, 15 * 60])!
        expect(open(d)).toEqual(['09:00-12:00', '13:00-14:00', '15:00-17:00'])
        expect(open(d, '2027-01-11')).toEqual(['09:00-12:00', '13:00-17:00'])
        expect(hoursFor(d, '2027-01-01').dates).toEqual([{ date: '2027-01-04', hours: null, breaks: [[720, 780], [840, 900]] }])
        // The same again changes nothing.
        expect(withBlock(d, '2027-01-04', [14 * 60, 15 * 60])).toBe(d)
    })

    it('a day off closes the date; clearing brings the usual hours back', () => {
        const d = withBlock(base(), '2027-01-04', null)!
        expect(open(d)).toEqual([])
        expect(hoursFor(d, '2027-01-01').dates[0].hours).toEqual([])
        expect(open(withoutChanges(d, '2027-01-04'))).toEqual(['09:00-12:00', '13:00-17:00'])
    })

    it('handles dates saved the older way without leaving two entries', () => {
        const d = { ...base(), specificBreaks: { '2027-01-04': [lunch] } }
        const next = withBlock(d, '2027-01-04', [600, 660])!
        expect(Object.keys(next.specificBreaks!)).toEqual(['2027/01/04'])
        expect(withoutChanges(next, '2027-01-04').specificBreaks).toEqual({})
    })

    it('blocks until midnight, refuses an eleventh break, and hides past dates', () => {
        expect(open(withBlock(base(), '2027-01-04', [16 * 60, 1440])!)).toEqual(['09:00-12:00', '13:00-16:00'])
        let d = base()
        for (let i = 0; i < 9; i++) d = withBlock(d, '2027-01-04', [i * 10, i * 10 + 5] as Span)!
        expect(withBlock(d, '2027-01-04', [1000, 1010])).toBeNull()
        expect(hoursFor(withBlock(base(), '2027-01-04', null)!, '2027-01-05').dates).toEqual([])
    })

    it('changes one weekday only, and remembers its hours while it’s off', () => {
        const d = withDay(base(), 1, { working: true, hours: [[600, 1440]], breaks: [] })
        expect(open(d, '2027-01-05')).toEqual(['10:00-00:00'])
        expect(hoursFor(d, '2027-01-01').week[1].hours).toEqual([[600, 1440]])
        const off = withDay(d, 1, { working: false, hours: [], breaks: [] })
        expect(open(off, '2027-01-05')).toEqual([])
        expect(hoursFor(off, '2027-01-01').week[1].hours).toEqual([[600, 1440]])
        expect(off.week[0]).toBe(d.week[0])
    })
})
