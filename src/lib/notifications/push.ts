// Sends alerts to phones with the companion app, through Expo's push service.
// Relative imports only: Trigger.dev uses this too.

import { createAdminClient } from '../../app/utils/supabase/admin'
import { alertFor, plainTitle, readChoices } from './alerts'

const SEND = 'https://exp.host/--/api/v2/push/send'
const RECEIPTS = 'https://exp.host/--/api/v2/push/getReceipts'
const TIMEOUT_MS = 5000
/** Expo knows what became of an alert after about 15 minutes, and forgets after a day. */
const RECEIPT_MS = { from: 15 * 60_000, to: 23 * 3_600_000 }

export const isPushToken = (t: unknown): t is string => typeof t === 'string' && /^Expo(nent)?PushToken\[[\w-]{10,100}\]$/.test(t)

type Result = { status: 'ok'; id?: string } | { status: 'error'; message?: string; details?: { error?: string } }
type Device = { token: string; alerts: unknown; last_ticket: string | null; last_ticket_at: string | null }

async function expo<T>(url: string, body: unknown): Promise<T> {
    const key = process.env.EXPO_ACCESS_TOKEN
    const res = await fetch(url, {
        method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS), body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    })
    const json = await res.json().catch(() => null)
    if (!res.ok || !json?.data) throw new Error(json?.errors?.[0]?.message ?? `Expo answered ${res.status}`)
    return json.data
}

const gone = (r: Result | undefined) => r?.status === 'error' && r.details?.error === 'DeviceNotRegistered'
const complain = (r: Result | undefined) => { if (r?.status === 'error' && !gone(r)) console.error('[push] not delivered:', r.details?.error ?? r.message) }

export interface PushNote { id?: string; title: string; body: string; type: string; business_id: string; appointment_id: string | null }

/** Alerts the business's phones. Never throws: the booking or payment is already saved. */
export async function pushToBusiness(note: PushNote): Promise<void> {
    try {
        const db = createAdminClient()
        const { data, error } = await db.from('push_devices').select('token, alerts, last_ticket, last_ticket_at').eq('business_id', note.business_id)
        // Nobody has the app yet, or its table isn't there yet.
        if (error || !data?.length) return
        const devices = data as Device[]
        const wanted = devices.filter(d => readChoices(d.alerts)[alertFor(note.type)]).slice(0, 100)
        const dropped = new Set<string>()

        if (wanted.length) {
            const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('business_id', note.business_id).eq('read', false)
            const results = await expo<Result[]>(SEND, wanted.map(d => ({
                to: d.token, title: plainTitle(note.title), body: note.body, sound: 'default', priority: 'high', badge: count ?? undefined,
                data: { appointmentId: note.appointment_id, notificationId: note.id ?? null },
            })))
            await Promise.all(wanted.map(async (d, i) => {
                const r = results[i]
                complain(r)
                if (gone(r)) dropped.add(d.token)
                // Keeps a ticket until it has been looked up below.
                else if (r?.status === 'ok' && r.id && !waiting(d)) await db.from('push_devices').update({ last_ticket: r.id, last_ticket_at: new Date().toISOString() }).eq('token', d.token)
            }))
        }

        // What became of earlier alerts: a phone without the app any more is forgotten.
        const check = devices.filter(d => d.last_ticket && due(d))
        if (check.length) {
            const receipts = await expo<Record<string, Result>>(RECEIPTS, { ids: check.map(d => d.last_ticket) })
            for (const d of check) { complain(receipts[d.last_ticket!]); if (gone(receipts[d.last_ticket!])) dropped.add(d.token) }
        }
        if (dropped.size) await db.from('push_devices').delete().in('token', [...dropped])
    } catch (err: any) {
        console.error('[push] failed:', err?.message)
    }
}

const age = (d: Device) => Date.now() - Date.parse(d.last_ticket_at ?? '')
const waiting = (d: Device) => !!d.last_ticket && age(d) < RECEIPT_MS.from
const due = (d: Device) => age(d) >= RECEIPT_MS.from && age(d) < RECEIPT_MS.to
