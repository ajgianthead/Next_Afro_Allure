import { describe, expect, it } from 'vitest'
import { buildOpenings, joinWindows, mergeOpenings, openingsCaption, startTimesInWindows, timeLabel, windowLabel, type ServiceStarts } from './openings'
import { planList } from './graphic'

describe('startTimesInWindows', () => {
    it('fits back-to-back appointments in a window', () => {
        const times = startTimesInWindows([['2030-03-05T09:00:00Z', '2030-03-05T19:00:00Z']], 300)
        expect(times.map(t => t.toISOString())).toEqual(['2030-03-05T09:00:00.000Z', '2030-03-05T14:00:00.000Z'])
    })
    it('rounds up to the quarter hour and skips windows that are too short', () => {
        const times = startTimesInWindows([['2030-03-05T09:05:00Z', '2030-03-05T10:00:00Z'], ['2030-03-05T12:10:00Z', '2030-03-05T14:00:00Z']], 60)
        expect(times.map(t => t.toISOString())).toEqual(['2030-03-05T12:15:00.000Z'])
    })
    it('caps the list', () => {
        expect(startTimesInWindows([['2030-03-05T08:00:00Z', '2030-03-05T20:00:00Z']], 30, 3)).toHaveLength(3)
    })
})

describe('openingsCaption', () => {
    it('lists days with times and the link', () => {
        const text = openingsCaption('Kay', [{ label: 'Thu 3/5', times: ['10 AM', '2 PM'] }, { label: 'Fri 3/6', times: [] }], 'kay.afroallure.co')
        expect(text).toContain('Thu 3/5: 10 AM, 2 PM')
        expect(text).not.toContain('Fri')
        expect(text).toContain('Book now: kay.afroallure.co')
    })
})

describe('mergeOpenings', () => {
    const a = { name: 'Silk Press', days: [{ date: '2027-01-05', times: ['9 AM', '11 AM', '2 PM'] }, { date: '2027-01-06', times: ['10 AM'] }] }
    const b = { name: 'Knotless', days: [{ date: '2027-01-05', times: ['9 AM', '1 PM'] }, { date: '2027-01-07', times: ['8 AM'] }] }
    it('keeps shared times plain, marks the rest, and caps each day', () => {
        const m = mergeOpenings([a, b])
        expect(m.legend).toBe('¹ Silk Press  ² Knotless')
        expect(m.days).toEqual([
            { date: '2027-01-05', times: ['9 AM', '11 AM¹', '1 PM²'] },
            { date: '2027-01-06', times: ['10 AM¹'] },
            { date: '2027-01-07', times: ['8 AM²'] },
        ])
    })
    it('is the single service unchanged', () => {
        expect(mergeOpenings([a])).toEqual({ days: a.days, legend: 'Silk Press' })
    })
})

describe('windows', () => {
    it('labels times', () => {
        expect([timeLabel(0), timeLabel(600), timeLabel(720), timeLabel(810)]).toEqual(['12 AM', '10 AM', '12 PM', '1:30 PM'])
        expect(windowLabel(600, 840)).toBe('10 AM – 2 PM')
        expect(windowLabel(600, 690)).toBe('10 – 11:30 AM')
    })
    it('joins start times that touch or overlap', () => {
        expect(joinWindows([{ start: 660, minutes: 60 }, { start: 600, minutes: 60 }, { start: 900, minutes: 30 }])).toEqual([[600, 720], [900, 930]])
    })
})

describe('buildOpenings', () => {
    const svc = (id: string, minutes: number, starts: number[]): ServiceStarts => ({ id, name: id, minutes, days: [{ date: '2027-01-05', starts }] })
    const quarter = (a: number, b: number) => Array.from({ length: (b - a) / 15 + 1 }, (_, i) => a + i * 15)
    it('windows cover every service’s open time', () => {
        const r = buildOpenings([svc('A', 60, quarter(600, 660)), svc('B', 30, [900])], 'windows', true)
        expect(r).toEqual({ days: [{ date: '2027-01-05', times: ['10 AM – 12 PM', '3 – 3:30 PM'] }], legend: 'All services', varies: true })
    })
    it('every lists all start times, with no cap', () => {
        expect(buildOpenings([svc('A', 60, quarter(540, 1020))], 'every').days[0].times).toHaveLength(33)
    })
    it('few stays short and spaced out', () => {
        expect(buildOpenings([svc('A', 90, quarter(540, 1020))], 'few').days[0].times).toEqual(['9 AM', '10:30 AM', '12 PM', '1:30 PM'])
    })
    it('takes more than three services, unmarked', () => {
        const r = buildOpenings(['A', 'B', 'C', 'D', 'E'].map((n, i) => svc(n, 60, [600 + i * 60])), 'every')
        expect(r.days[0].times).toEqual(['10 AM', '11 AM', '12 PM', '1 PM', '2 PM'])
        expect(r).toMatchObject({ legend: '5 services', varies: true })
    })
})

describe('planList', () => {
    it('keeps every time, across as many images as it takes', () => {
        const days = [1, 2, 3].map(d => ({ date: `2027-01-0${d}`, times: Array.from({ length: 40 }, (_, i) => `t${d}-${i}`) }))
        const pages = planList(days, () => 100, 440, 10, 12)
        expect(pages.length).toBeGreaterThan(1)
        expect(pages.flat().flatMap(b => b.lines.flat())).toEqual(days.flatMap(d => d.times))
        for (const p of pages) expect(p.reduce((n, b) => n + b.lines.length + 0.6, 0)).toBeLessThanOrEqual(12)
        // A day too long for one image carries on, marked as continued.
        const long = planList([{ date: 'x', times: Array.from({ length: 80 }, (_, i) => `t${i}`) }], () => 100, 440, 10, 12)
        expect(long.map(p => p[0].more)).toEqual([false, true])
        expect(long.flat().flatMap(b => b.lines.flat())).toHaveLength(80)
    })
    it('is one image when it fits', () => expect(planList([{ date: 'a', times: ['x'] }], () => 100, 440, 10, 12)).toHaveLength(1))
})
