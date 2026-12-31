// Imports a business's personal calendar (its secret iCal address) as busy
// times. Relative imports only: also runs inside Trigger.dev
// (src/trigger/calendarImport.ts). Not a server action.

import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { parseBusy } from '../ics'

type Db = { from: (table: string) => any }

const MAX_BYTES = 5 * 1024 * 1024
const MAX_BLOCKS = 3000
/** Busy times are kept this far ahead (the booking page shows up to 13 months). */
const AHEAD_DAYS = 400

/** https:// (or webcal://) only; null when it isn't a usable address. */
export function normalizeCalendarUrl(raw: string): string | null {
    const s = raw.trim().replace(/^webcals?:\/\//i, 'https://')
    try {
        const u = new URL(s)
        if (u.protocol !== 'https:' || u.username || u.password) return null
        if (u.hostname === 'localhost' || u.hostname.endsWith('.local') || u.hostname.endsWith('.internal')) return null
        return u.toString()
    } catch {
        return null
    }
}

function privateAddress(ip: string): boolean {
    if (isIP(ip) === 6) {
        const v = ip.toLowerCase()
        if (v.startsWith('::ffff:')) return privateAddress(v.slice(7))
        return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')
    }
    const [a, b] = ip.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
}

async function assertPublicHost(url: URL) {
    const host = url.hostname.replace(/^\[|\]$/g, '')
    const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
    if (!addrs.length || addrs.some(a => privateAddress(a.address))) throw new Error('That address can’t be reached.')
}

/** Fetches the calendar text (https only, public hosts only, size and time limits). */
export async function fetchCalendar(rawUrl: string): Promise<string> {
    const first = normalizeCalendarUrl(rawUrl)
    if (!first) throw new Error('Use the calendar’s secret address that starts with https:// or webcal://')
    let url: string = first
    for (let hop = 0; hop < 4; hop++) {
        const u: URL = new URL(url)
        await assertPublicHost(u)
        const res: Response = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { Accept: 'text/calendar, */*' } })
        if (res.status >= 300 && res.status < 400) {
            const next: string | null = res.headers.get('location')
            const resolved: string | null = next ? normalizeCalendarUrl(new URL(next, u).toString()) : null
            if (!resolved) throw new Error('The calendar address redirected somewhere we can’t follow.')
            url = resolved
            continue
        }
        if (!res.ok) throw new Error(res.status === 404 || res.status === 403 ? 'The calendar wasn’t found. Check the address (it may have been reset).' : `The calendar couldn’t be loaded (${res.status}).`)
        const reader = res.body?.getReader()
        if (!reader) return ''
        const chunks: Uint8Array[] = []
        let size = 0
        for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            size += value.length
            if (size > MAX_BYTES) { await reader.cancel(); throw new Error('That calendar is too large to import.') }
            chunks.push(value)
        }
        const text = new TextDecoder().decode(Buffer.concat(chunks))
        if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('That address isn’t a calendar (.ics). Use the secret iCal address.')
        return text
    }
    throw new Error('The calendar address redirected too many times.')
}

export interface ImportResult { ok: boolean; count: number; status: string }

/**
 * Replaces the business's imported busy times with what its calendar says
 * now. On a failed fetch the previous busy times are kept (so a blip doesn't
 * open up times the business is actually busy) and the status says why.
 */
export async function refreshBusyCalendar(db: Db, businessId: string): Promise<ImportResult> {
    const { data: row } = await db.from('business_calendars').select('import_url').eq('business_id', businessId).maybeSingle()
    if (!row?.import_url) {
        await db.from('calendar_busy').delete().eq('business_id', businessId)
        return { ok: true, count: 0, status: '' }
    }
    const { data: biz } = await db.from('business_users').select('account_settings').eq('business_id', businessId).maybeSingle()
    const zone = (biz?.account_settings as any)?.timezone || 'America/New_York'
    const stamp = new Date().toISOString()
    try {
        const text = await fetchCalendar(row.import_url)
        const now = Date.now()
        const blocks = parseBusy(text, { from: new Date(now - 86_400_000), to: new Date(now + AHEAD_DAYS * 86_400_000), zone }).slice(0, MAX_BLOCKS)
        const { error: delError } = await db.from('calendar_busy').delete().eq('business_id', businessId)
        if (delError) throw new Error('Could not save busy times.')
        for (let i = 0; i < blocks.length; i += 500) {
            const { error } = await db.from('calendar_busy').insert(blocks.slice(i, i + 500).map(b => ({ business_id: businessId, start: b.start, end: b.end })))
            if (error) throw new Error('Could not save busy times.')
        }
        const status = `ok:${blocks.length}`
        await db.from('business_calendars').update({ import_status: status, imported_at: stamp }).eq('business_id', businessId)
        return { ok: true, count: blocks.length, status }
    } catch (e) {
        const status = `error:${e instanceof Error ? e.message : 'The calendar couldn’t be loaded.'}`
        await db.from('business_calendars').update({ import_status: status, imported_at: stamp }).eq('business_id', businessId)
        return { ok: false, count: 0, status }
    }
}
