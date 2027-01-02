import { beforeEach, describe, expect, it, vi } from 'vitest'

const T1 = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]', T2 = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]'
let devices: any[], deleted: string[], updated: Record<string, any>, listError: any, insertError: any, inserted: any[]
const db = {
    from: (table: string) => table === 'push_devices' ? {
        select: () => ({ eq: async () => ({ data: listError ? null : devices, error: listError }) }),
        update: (v: any) => ({ eq: async (_: string, token: string) => { updated[token] = v; return {} } }),
        delete: () => ({ in: async (_: string, t: string[]) => { deleted.push(...t); return {} } }),
    } : {
        select: () => ({ eq: () => ({ eq: async () => ({ count: 3 }) }) }),
        insert: async (row: any) => { inserted.push(row); return { error: insertError } },
    },
}
vi.mock('../../app/utils/supabase/admin', () => ({ createAdminClient: () => db }))

import { alertFor, plainTitle, readChoices } from './alerts'
import { isPushToken } from './push'
import { notifyBusiness } from './notify'

const device = (token: string, over = {}) => ({ token, alerts: {}, last_ticket: null, last_ticket_at: null, ...over })
const note = { title: '‼️Cancelled Appointment Alert‼️', body: 'Maya cancelled.', type: 'cancelled-booking', business_id: 'b', appointment_id: 'a' }
const answer = (data: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => ({ data }) })
const calls = () => vi.mocked(fetch).mock.calls.map(([url, o]) => ({ url: String(url), body: JSON.parse((o as any).body) }))

beforeEach(() => {
    devices = [device(T1)]; deleted = []; updated = {}; inserted = []; listError = insertError = null
    vi.stubGlobal('fetch', vi.fn(async (url: string) => answer(String(url).includes('send') ? [{ status: 'ok', id: 'r1' }] : {})))
    vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('phone alerts', () => {
    it('saves the notification and alerts the phone', async () => {
        await notifyBusiness(db as any, note)
        expect(inserted[0]).toMatchObject({ read: false, title: note.title })
        expect(calls()[0].body).toEqual([expect.objectContaining({ to: T1, title: 'Cancelled Appointment Alert', badge: 3, data: { appointmentId: 'a', notificationId: inserted[0].id } })])
        expect(updated[T1].last_ticket).toBe('r1')
    })
    it('respects each phone’s choices, and stays quiet when told to', async () => {
        devices = [device(T1, { alerts: { changes: false } }), device(T2)]
        await notifyBusiness(db as any, note)
        expect(calls()[0].body.map((m: any) => m.to)).toEqual([T2])
        vi.mocked(fetch).mockClear()
        await notifyBusiness(db as any, { ...note, type: 'waitlist' })
        await notifyBusiness(db as any, note, { quiet: true })
        expect(fetch).not.toHaveBeenCalled()
        expect(inserted).toHaveLength(3)
    })
    it('never throws: no table, no phones, or Expo down', async () => {
        listError = { message: 'no table' }; await notifyBusiness(db as any, note)
        listError = null; devices = []; await notifyBusiness(db as any, note)
        expect(fetch).not.toHaveBeenCalled()
        devices = [device(T1)]; vi.mocked(fetch).mockRejectedValue(new Error('down'))
        expect(await notifyBusiness(db as any, note)).toEqual({ error: null })
    })
    it('reports a notification that couldn’t be saved', async () => {
        insertError = { message: 'nope' }
        expect((await notifyBusiness(db as any, note)).error).toEqual(insertError)
    })
    it('forgets phones that no longer have the app, now or from an earlier alert', async () => {
        const gone = { status: 'error', details: { error: 'DeviceNotRegistered' } }
        devices = [device(T1), device(T2, { last_ticket: 'old', last_ticket_at: new Date(Date.now() - 3_600_000).toISOString() })]
        vi.mocked(fetch).mockImplementation(async (url: any) => answer(String(url).includes('send') ? [gone, { status: 'ok', id: 'r2' }] : { old: gone }) as any)
        await notifyBusiness(db as any, note)
        expect(deleted.sort()).toEqual([T1, T2])
    })
    it('keeps a fresh ticket until it can be looked up', async () => {
        devices = [device(T1, { last_ticket: 'new', last_ticket_at: new Date().toISOString() })]
        await notifyBusiness(db as any, note)
        expect(updated).toEqual({}); expect(fetch).toHaveBeenCalledTimes(1)
    })
})

describe('choices', () => {
    it('sorts notifications into the four switches', () => {
        expect(['new-booking', 'booking-confirmed', 'cancelled-booking', 'rescheduled-booking', 'payment-received', 'refund-failed', 'waitlist'].map(alertFor))
            .toEqual(['bookings', 'bookings', 'changes', 'changes', 'payments', 'payments', 'waitlist'])
        expect(readChoices({ bookings: false, payments: 'no', other: true })).toEqual({ bookings: false, changes: true, payments: true, waitlist: false })
        expect(plainTitle('Refund for 2 services')).toBe('Refund for 2 services')
    })
    it('accepts only real phone addresses', () => {
        expect(isPushToken(T1)).toBe(true)
        for (const no of [null, 'x', 'ExponentPushToken[]', 'ExponentPushToken[a b]', `${T1}x`]) expect(isPushToken(no)).toBe(false)
    })
})
