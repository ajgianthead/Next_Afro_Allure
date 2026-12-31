import { describe, expect, it } from 'vitest'
import { buildCalendar, foldLine, googleCalendarUrl, parseBusy } from './ics'

const cal = (...events: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events, 'END:VCALENDAR'].join('\r\n')
const ev = (...props: string[]) => ['BEGIN:VEVENT', ...props, 'END:VEVENT'].join('\r\n')
const range = { from: new Date('2027-01-01T00:00:00Z'), to: new Date('2027-03-01T00:00:00Z'), zone: 'America/New_York' }

describe('ics out', () => {
    it('writes a feed with escaped text and folded lines', () => {
        const ics = buildCalendar({ name: 'Braids, by Kayla', events: [{ uid: 'a@afroallure.co', start: '2027-01-05T19:00:00Z', end: '2027-01-05T21:00:00Z', summary: 'Silk Press; Bri', description: 'x'.repeat(200) }] })
        expect(ics).toContain('X-WR-CALNAME:Braids\\, by Kayla')
        expect(ics).toContain('DTSTART:20270105T190000Z')
        expect(ics).toContain('SUMMARY:Silk Press\\; Bri')
        expect(ics.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75)).toBe(true)
        expect(foldLine('short')).toBe('short')
    })
    it('builds a Google Calendar link', () => {
        const url = googleCalendarUrl({ title: 'Silk Press', start: '2027-01-05T19:00:00Z', end: '2027-01-05T21:00:00Z' })
        expect(url).toContain('dates=20270105T190000Z%2F20270105T210000Z')
    })
})

describe('busy import', () => {
    it('reads UTC, TZID, floating and Windows zone times', () => {
        const busy = parseBusy(cal(
            ev('UID:1', 'DTSTART:20270105T150000Z', 'DTEND:20270105T160000Z'),
            ev('UID:2', 'DTSTART;TZID=America/Chicago:20270106T090000', 'DTEND;TZID=America/Chicago:20270106T100000'),
            ev('UID:3', 'DTSTART:20270107T090000', 'DURATION:PT30M'),
            ev('UID:4', 'DTSTART;TZID=Pacific Standard Time:20270108T090000', 'DTEND;TZID=Pacific Standard Time:20270108T093000'),
        ), range)
        expect(busy).toEqual([
            { start: '2027-01-05T15:00:00.000Z', end: '2027-01-05T16:00:00.000Z' },
            { start: '2027-01-06T15:00:00.000Z', end: '2027-01-06T16:00:00.000Z' },
            { start: '2027-01-07T14:00:00.000Z', end: '2027-01-07T14:30:00.000Z' },
            { start: '2027-01-08T17:00:00.000Z', end: '2027-01-08T17:30:00.000Z' },
        ])
    })
    it('skips free and cancelled events, alarms do not confuse it, all-day blocks the day', () => {
        const busy = parseBusy(cal(
            ev('UID:1', 'DTSTART:20270105T150000Z', 'DTEND:20270105T160000Z', 'TRANSP:TRANSPARENT'),
            ev('UID:2', 'DTSTART:20270105T170000Z', 'DTEND:20270105T180000Z', 'STATUS:CANCELLED'),
            ev('UID:3', 'DTSTART;VALUE=DATE:20270110', 'DTEND;VALUE=DATE:20270111', 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'END:VALARM'),
        ), range)
        expect(busy).toEqual([{ start: '2027-01-10T05:00:00.000Z', end: '2027-01-11T05:00:00.000Z' }])
    })
    it('expands weekly rules with BYDAY, COUNT, EXDATE and moved instances', () => {
        const busy = parseBusy(cal(
            ev('UID:gym', 'DTSTART;TZID=America/New_York:20270104T180000', 'DTEND;TZID=America/New_York:20270104T190000',
                'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4', 'EXDATE;TZID=America/New_York:20270106T180000'),
            ev('UID:gym', 'RECURRENCE-ID;TZID=America/New_York:20270111T180000', 'DTSTART;TZID=America/New_York:20270111T200000', 'DTEND;TZID=America/New_York:20270111T210000'),
        ), range)
        expect(busy.map(b => b.start)).toEqual([
            '2027-01-04T23:00:00.000Z', // Mon
            // Wed 6th excluded
            '2027-01-12T01:00:00.000Z', // Mon 11th moved to 8pm
            '2027-01-13T23:00:00.000Z', // Wed 13th (4th of COUNT)
        ])
    })
    it('keeps local time across daylight saving and handles monthly nth weekday', () => {
        const busy = parseBusy(cal(
            ev('UID:m', 'DTSTART;TZID=America/New_York:20270209T100000', 'DTEND;TZID=America/New_York:20270209T110000', 'RRULE:FREQ=MONTHLY;BYDAY=2TU;UNTIL=20270430T000000Z'),
        ), { ...range, to: new Date('2027-06-01T00:00:00Z') })
        expect(busy.map(b => b.start)).toEqual(['2027-02-09T15:00:00.000Z', '2027-03-09T15:00:00.000Z', '2027-04-13T14:00:00.000Z'])
    })
    it('daily with interval, clipped to the range', () => {
        const busy = parseBusy(cal(ev('UID:d', 'DTSTART:20261230T120000Z', 'DTEND:20261230T130000Z', 'RRULE:FREQ=DAILY;INTERVAL=2')), { ...range, to: new Date('2027-01-06T00:00:00Z') })
        expect(busy.map(b => b.start)).toEqual(['2027-01-01T12:00:00.000Z', '2027-01-03T12:00:00.000Z', '2027-01-05T12:00:00.000Z'])
    })
})
