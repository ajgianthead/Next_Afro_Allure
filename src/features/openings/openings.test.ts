import { describe, expect, it } from 'vitest'
import { mergeOpenings, openingsCaption, startTimesInWindows } from './openings'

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
