import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { slotIsOpen, type SqlRunner } from './slotData'

const NY = 'America/New_York'
const day = { isChecked: true, timeRanges: [{ start: { hour: 9, minute: 0 }, end: { hour: 17, minute: 0 } }] }
const availability = { week: [day, day, day, day, day, day, day], specificDates: {} }
const at = (h: number, m = 0) => DateTime.fromObject({ year: 2027, month: 3, day: 8, hour: h, minute: m }, { zone: NY })

/** A fake database: one business, one 3-hour service, the appointments given. */
function db(appts: { start: string; end: string; rest_minutes?: number | null }[], scheduling: object = {}): SqlRunner {
    return {
        query: async (sql: string) => {
            if (sql.includes('FROM business_users')) return { rows: [{ account_settings: { timezone: NY }, scheduling: { stepMinutes: 30, ...scheduling } }] }
            if (sql.includes('FROM services')) return { rows: [{ id: 's1', name: 'Stitch braids', length: 180, style_options: null, rest_minutes: null }] }
            if (sql.includes('FROM appointments')) return { rows: appts.map(a => ({ rest_minutes: null, ...a })) }
            return { rows: [] }
        },
    }
}
const check = (d: SqlRunner, h: number, m = 0) => slotIsOpen(d, { businessId: 'b1', availability, start: at(h, m).toISO()!, durationMinutes: 180, serviceId: 's1' })

describe('server slot check', () => {
    it('accepts what is offered and refuses taken or out-of-hours times', async () => {
        const d = db([{ start: at(9).toISO()!, end: at(12).toISO()! }])
        expect(await check(d, 12)).toBe(true)
        expect(await check(d, 10)).toBe(false)
        expect(await check(d, 15)).toBe(false)
    })

    it('still takes a free time smart scheduling stopped offering after another booking', async () => {
        // 2:00 was offered; then someone booked 9:00, and smart now offers only 12:00.
        expect(await check(db([{ start: at(9).toISO()!, end: at(12).toISO()! }]), 14)).toBe(true)
    })

    it('enforces set start times, limits and rest', async () => {
        expect(await check(db([], { mode: 'fixed', fixedTimes: ['09:00'] }), 13)).toBe(false)
        expect(await check(db([{ start: at(9).toISO()!, end: at(10).toISO()! }], { limits: { day: 1 } }), 13)).toBe(false)
        // 30 minutes rest after a 12:00–3:00 appointment blocks a 3:00 start… (and 3:00 + 3h runs past 5 anyway)
        expect(await check(db([{ start: at(12).toISO()!, end: at(15).toISO()!, rest_minutes: 30 }]), 9)).toBe(true)
        expect(await check(db([{ start: at(13).toISO()!, end: at(15).toISO()!, rest_minutes: 30 }]), 10)).toBe(true)
        // …and a 10:30 start would run into the 1:00 appointment.
        expect(await check(db([{ start: at(13).toISO()!, end: at(15).toISO()!, rest_minutes: 30 }]), 10, 30)).toBe(false)
    })
})
