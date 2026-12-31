import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { startTimes, isBookableStart, placementWarning } from './slots'
import { bookableOptions, DEFAULT_SCHEDULING, parseScheduling, resolveGap, schedulingProblem, slotRules, type BookableService, type SchedulingSettings } from './scheduling'
import type { WeekDay } from './utils'

const NY = 'America/New_York'
const hours = (sh: number, eh: number, breaks: [number, number, number, number][] = []): WeekDay => ({
    isChecked: true,
    timeRanges: [{ start: { hour: sh, minute: 0 }, end: { hour: eh, minute: 0 } }],
    breaks: breaks.map(([a, b, c, d]) => ({ start: { hour: a, minute: b }, end: { hour: c, minute: d } })),
})
const everyDay = (d: WeekDay) => ({ week: [d, d, d, d, d, d, d], specificDates: {} })
// Monday 2 Nov 2026.
const ny = (h: number, m = 0, d = 2) => DateTime.fromObject({ year: 2026, month: 11, day: d, hour: h, minute: m }, { zone: NY })
const fmt = (ms: number[]) => ms.map(t => DateTime.fromMillis(t, { zone: NY }).toFormat('HH:mm'))
const appt = (sh: number, sm: number, eh: number, em: number, d = 2) => ({ start: ny(sh, sm, d).toISO()!, end: ny(eh, em, d).toISO()! })

const svc = (name: string, minutes: number): BookableService => ({ id: name, name, length: minutes })
const threeHourOnly = [svc('Stitch braids', 180)]

function times(opts: {
    open?: [number, number]
    breaks?: [number, number, number, number][]
    busy?: { start: string; end: string }[]
    minutes: number
    settings?: Partial<SchedulingSettings>
    services?: BookableService[]
    rest?: number
    d?: number
}) {
    const s = { ...DEFAULT_SCHEDULING, stepMinutes: 30, ...opts.settings }
    const d = opts.d ?? 2
    return fmt(startTimes({
        schedule: everyDay(hours(opts.open?.[0] ?? 9, opts.open?.[1] ?? 17, opts.breaks)),
        busy: opts.busy ?? [],
        tz: NY,
        durationMinutes: opts.minutes,
        from: ny(0, 0, d).toISO()!,
        to: ny(0, 0, d).endOf('day').toISO()!,
        notBefore: 0,
        rules: slotRules(s, { services: opts.services ?? threeHourOnly, restAfterMinutes: opts.rest ?? s.restMinutes }),
    }))
}

describe('smart scheduling', () => {
    it('9–3, 3-hour styles: only starts that leave room for another client', () => {
        expect(times({ open: [9, 15], minutes: 180 })).toEqual(['09:00', '12:00'])
    })

    it('9–5, 3-hour styles: 9:00 and 2:00, never 12:00 (it strands 3–5)', () => {
        expect(times({ minutes: 180 })).toEqual(['09:00', '14:00'])
    })

    it('packs back-to-back once a gap cannot be avoided', () => {
        // 9:00 booked: 12:00 only (the spare 2 hours land at the end of the day).
        expect(times({ minutes: 180, busy: [appt(9, 0, 12, 0)] })).toEqual(['12:00'])
        // 2:00 booked first: 11:00 only (the spare time lands in the morning).
        expect(times({ minutes: 180, busy: [appt(14, 0, 17, 0)] })).toEqual(['11:00'])
    })

    it('a 2-hour service on the menu makes 2-hour gaps worth keeping', () => {
        const services = [...threeHourOnly, svc('Silk press', 120)]
        expect(times({ minutes: 180, services })).toEqual(['09:00', '11:00', '11:30', '12:00', '14:00'])
    })

    it('"Always offer" keeps 9:00 even after 2:00 is booked', () => {
        const settings = { alwaysOffer: ['09:00'] }
        expect(times({ minutes: 180, busy: [appt(14, 0, 17, 0)], settings })).toEqual(['09:00', '11:00'])
    })

    it('turned off, it is every interval where the style fits', () => {
        expect(times({ open: [9, 15], minutes: 180, settings: { smart: false } })).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'])
    })

    it('the gap can be set by hand or from a picked size and length', () => {
        const knotless: BookableService = {
            id: 'k', name: 'Knotless', length: 120, style_options: {
                enabled: true, sizes: [{ id: 's', label: 'Small' }, { id: 'm', label: 'Medium' }], lengths: [{ id: 'w', label: 'Waist' }],
                grid: { 's|w': { price: 30000, extraMinutes: 300, available: true }, 'm|w': { price: 20000, extraMinutes: 120, available: true } },
            },
        }
        const options = bookableOptions([knotless, svc('Silk press', 120)])
        expect(options.map(o => `${o.label} ${o.minutes}`)).toEqual(['Silk press 120', 'Knotless — Medium · Waist 240', 'Knotless — Small · Waist 420'])
        expect(resolveGap({ ...DEFAULT_SCHEDULING }, [knotless]).minutes).toBe(240)
        expect(resolveGap({ ...DEFAULT_SCHEDULING, gap: { kind: 'option', serviceId: 'k', sizeId: 's', lengthId: 'w' } }, [knotless]).minutes).toBe(420)
        expect(resolveGap({ ...DEFAULT_SCHEDULING, gap: { kind: 'option', serviceId: 'gone' } }, [knotless])).toMatchObject({ minutes: 240, fellBack: true })
        expect(resolveGap({ ...DEFAULT_SCHEDULING, gap: { kind: 'minutes', minutes: 90 } }, [knotless]).minutes).toBe(90)
    })
})

describe('0-minute services', () => {
    it('get start times inside open hours (not at closing) and take no space', () => {
        const t = times({ open: [9, 11], minutes: 0, settings: { stepMinutes: 60 } })
        expect(t).toEqual(['09:00', '10:00'])
        // Another booking can start at the same time.
        expect(times({ open: [9, 12], minutes: 60, busy: [appt(10, 0, 10, 0)], settings: { smart: false, stepMinutes: 60 } })).toContain('10:00')
    })
})

describe('day rules', () => {
    it('finish by: a 3-hour style can start at 2:00, a 4-hour style no later than 1:00', () => {
        const settings = { finishBy: '17:00', smart: false }
        expect(times({ open: [9, 19], minutes: 180, settings }).at(-1)).toBe('14:00')
        expect(times({ open: [9, 19], minutes: 240, settings }).at(-1)).toBe('13:00')
    })

    it('last start time', () => {
        expect(times({ minutes: 60, settings: { smart: false, lastStart: '14:00' } }).at(-1)).toBe('14:00')
    })

    it('set start times: only those, when the style fits', () => {
        const settings = { mode: 'fixed' as const, fixedTimes: ['09:00', '13:00'] }
        expect(times({ minutes: 180, settings })).toEqual(['09:00', '13:00'])
        expect(times({ minutes: 300, settings })).toEqual(['09:00'])
        expect(times({ minutes: 180, settings, busy: [appt(9, 0, 12, 0)] })).toEqual(['13:00'])
    })

    it('long-style rules apply only to bookings over the length', () => {
        const settings = { smart: false, longRules: [{ overMinutes: 300, startTimes: ['09:00', '10:00'] }] }
        expect(times({ minutes: 420, settings })).toEqual(['09:00', '10:00'])
        expect(times({ minutes: 330, settings })).toEqual(['09:00', '10:00'])
        expect(times({ minutes: 240, settings })).toContain('13:00')
    })

    it('max per day, week and month count every appointment', () => {
        const busy = [appt(9, 0, 12, 0)]
        expect(times({ minutes: 120, busy, settings: { limits: { day: 1, week: null, month: null } } })).toEqual([])
        expect(times({ minutes: 120, busy, settings: { limits: { day: 2, week: null, month: null } } })).not.toEqual([])
        // Two earlier this week (Mon 2 Nov – Sun 8 Nov) fill a weekly limit of 2 for Wednesday.
        const week = [appt(9, 0, 10, 0, 2), appt(9, 0, 10, 0, 3)]
        expect(times({ minutes: 60, busy: week, d: 4, settings: { limits: { day: null, week: 2, month: null } } })).toEqual([])
        // The next week starts fresh.
        expect(times({ minutes: 60, busy: week, d: 9, settings: { limits: { day: null, week: 2, month: null } } })).not.toEqual([])
        expect(times({ minutes: 60, busy: week, d: 20, settings: { limits: { day: null, week: null, month: 2 } } })).toEqual([])
    })
})

describe('smart scheduling with finish-by', () => {
    it('measures gaps to the finish-by time, not closing', () => {
        // Open 8–7, finish by 5, 4-hour style, 2-hour smallest option, 30-minute spacing:
        // 11:30–12:30 would strand under 2 hours before 5:00; 1:00 ends exactly at 5:00.
        const services = [svc('Silk press', 120), svc('Stitch', 240)]
        expect(times({ open: [8, 19], minutes: 240, services, settings: { finishBy: '17:00' } })).toEqual(['08:00', '10:00', '10:30', '11:00', '13:00'])
    })
})

describe('breaks and rest', () => {
    it('breaks block booking and appointments pack against them', () => {
        // 9–5 with lunch 12:30–1:30 and only 3-hour styles: neither half fits two, so both
        // pack against lunch (9:30–12:30 and 1:30–4:30), never across it.
        expect(times({ minutes: 180, breaks: [[12, 30, 13, 30]] })).toEqual(['09:30', '13:30'])
        // A 1-hour style with gaps that small allowed: anything outside lunch.
        const t = times({ minutes: 60, breaks: [[12, 30, 13, 30]], settings: { smart: false } })
        expect(t).not.toContain('12:00')
        expect(t).not.toContain('13:00')
        expect(t).toContain('11:30')
        expect(t).toContain('13:30')
    })

    it('rest after the new booking must fit before the next appointment, not before closing', () => {
        // 1:00–5:00 booked; a 2-hour style with 30 minutes rest can start no later than 10:30.
        const t = times({ minutes: 120, busy: [appt(13, 0, 17, 0)], rest: 30, settings: { smart: false } })
        expect(t.at(-1)).toBe('10:30')
        // At the end of the day the rest can run past closing.
        expect(times({ minutes: 120, rest: 30, settings: { smart: false } }).at(-1)).toBe('15:00')
    })

    it('the server accepts exactly the offered times', () => {
        const s = { ...DEFAULT_SCHEDULING, stepMinutes: 30 }
        const base = { schedule: everyDay(hours(9, 17)), busy: [], tz: NY, durationMinutes: 180, notBefore: 0, rules: slotRules(s, { services: threeHourOnly, restAfterMinutes: 0 }) }
        expect(isBookableStart({ ...base, start: ny(9).toISO()! })).toBe(true)
        expect(isBookableStart({ ...base, start: ny(12).toISO()! })).toBe(false)
        expect(isBookableStart({ ...base, start: ny(14).toISO()! })).toBe(true)
    })
})

describe('saved settings', () => {
    it('reads safely and refuses impossible combinations', () => {
        expect(parseScheduling(null)).toEqual(DEFAULT_SCHEDULING)
        const p = parseScheduling({ stepMinutes: 2, fixedTimes: ['25:00', '09:00', '09:00'], limits: { day: '0' } })
        expect(p.stepMinutes).toBe(15)
        expect(p.fixedTimes).toEqual(['09:00'])
        expect(p.limits.day).toBeNull()
        expect(schedulingProblem({ ...DEFAULT_SCHEDULING, mode: 'fixed' }, null, true)).toMatch(/start time/)
        expect(schedulingProblem({ ...DEFAULT_SCHEDULING, limits: { day: 3, week: 2, month: null } }, null, true)).toMatch(/weekly/)
        const long = { ...DEFAULT_SCHEDULING, longRules: [{ overMinutes: 300, startTimes: ['09:00'] }] }
        expect(schedulingProblem(long, null, false)).toMatch(/Growth/)
        expect(schedulingProblem(long, long, false)).toBeNull()
    })
})

describe('warnings for times the business picks', () => {
    const rules = slotRules({ ...DEFAULT_SCHEDULING, finishBy: '17:00' }, { services: threeHourOnly, restAfterMinutes: 0 })
    const base = { schedule: everyDay(hours(9, 19, [[12, 30, 13, 30]])), busy: [appt(14, 0, 16, 0)], tz: NY, rules }
    it('explains what is wrong with a time', () => {
        expect(placementWarning({ ...base, start: ny(7).toISO()!, durationMinutes: 60 })).toMatch(/outside your hours/)
        expect(placementWarning({ ...base, start: ny(12).toISO()!, durationMinutes: 60 })).toMatch(/break/)
        expect(placementWarning({ ...base, start: ny(15).toISO()!, durationMinutes: 60 })).toMatch(/overlaps/)
        expect(placementWarning({ ...base, start: ny(16).toISO()!, durationMinutes: 120 })).toMatch(/finish-by/)
        expect(placementWarning({ ...base, start: ny(10).toISO()!, durationMinutes: 120 })).toMatch(/30m gap/)
        expect(placementWarning({ ...base, start: ny(9).toISO()!, durationMinutes: 210 })).toBeNull()
    })
})

describe('personal-calendar busy times (holds)', () => {
    const hold = (sh: number, sm: number, eh: number, em: number) => ({ ...appt(sh, sm, eh, em), hold: true })
    it('block their time but do not count toward the daily limit', () => {
        const withHolds = times({ minutes: 60, busy: [hold(9, 0, 10, 0), hold(11, 0, 12, 0)] as any, settings: { limits: { day: 1, week: null, month: null } } })
        expect(withHolds).not.toContain('09:00')
        expect(withHolds).not.toContain('11:00')
        expect(withHolds).toContain('10:00')
        expect(withHolds.length).toBeGreaterThan(0)
    })
    it('warn the business about its own busy time', () => {
        const rules = slotRules(DEFAULT_SCHEDULING, { services: threeHourOnly, restAfterMinutes: 0 })
        expect(placementWarning({ schedule: everyDay(hours(9, 19)), busy: [hold(14, 0, 15, 0)], tz: NY, rules, start: ny(14, 30).toISO()!, durationMinutes: 30 })).toMatch(/personal calendar/)
    })
})
