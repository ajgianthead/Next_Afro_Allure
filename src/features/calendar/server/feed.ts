// The private calendar feed and single-appointment files. Server only.

import { buildCalendar, type IcsEvent } from '../ics'
import { SITE_URL } from '@/lib/siteUrl'
import { formatBusinessAddress } from '@/lib/appointmentEmails/AppointmentEmails'

type Db = { from: (table: string) => any }

const DAY = 86_400_000

const serviceName = (a: any) => String(a?.service_data?.name ?? 'Appointment')
const clientName = (a: any) => [a?.client_metadata?.firstName, a?.client_metadata?.lastName].filter(Boolean).join(' ').trim()

/** The feed for a token, or null when the token isn't (or is no longer) valid. */
export async function feedForToken(db: Db, token: string): Promise<string | null> {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null
    const { data: cal } = await db.from('business_calendars').select('business_id, feed_show_names').eq('feed_token', token).maybeSingle()
    if (!cal) return null
    const [{ data: biz }, { data: appts }] = await Promise.all([
        db.from('business_users').select('business_name, account_settings').eq('business_id', cal.business_id).maybeSingle(),
        db.from('appointments').select('id, start, end, status, service_data, client_metadata')
            .eq('business', cal.business_id)
            .gt('end', new Date(Date.now() - 90 * DAY).toISOString())
            .lt('start', new Date(Date.now() + 400 * DAY).toISOString())
            .order('start', { ascending: true })
            .limit(5000),
    ])
    const location = formatBusinessAddress((biz?.account_settings as any)?.business_address)
    const events: IcsEvent[] = ((appts ?? []) as any[]).map(a => {
        const name = cal.feed_show_names ? clientName(a) : ''
        const pending = a.status === 'PENDING'
        return {
            uid: `${a.id}@afroallure.co`,
            start: a.start,
            end: a.end,
            summary: `${pending ? 'Pending: ' : ''}${name ? `${name} · ` : ''}${serviceName(a)}`,
            description: `Open in AfroAllure: ${SITE_URL}/dashboard`,
            location: location !== 'No business address' ? location : undefined,
            // Cancelled ones stay in the feed as cancelled, so calendars drop them.
            status: a.status === 'CANCELLED' ? 'CANCELLED' : pending ? 'TENTATIVE' : 'CONFIRMED',
        }
    })
    return buildCalendar({ name: `${biz?.business_name ?? 'AfroAllure'} bookings`, events, refreshMinutes: 30 })
}

/** One appointment as an .ics file for the client (needs the appointment and business ids, as in email links). */
export async function appointmentIcs(db: Db, appointmentId: string, businessId: string): Promise<string | null> {
    const uuid = /^[0-9a-f-]{36}$/i
    if (!uuid.test(appointmentId) || !uuid.test(businessId)) return null
    const { data: a } = await db.from('appointments').select('id, start, end, status, service_data, business').eq('id', appointmentId).eq('business', businessId).maybeSingle()
    if (!a) return null
    const { data: biz } = await db.from('business_users').select('business_name, account_settings').eq('business_id', businessId).maybeSingle()
    const location = formatBusinessAddress((biz?.account_settings as any)?.business_address)
    const business = biz?.business_name ?? 'your stylist'
    return buildCalendar({
        name: `${serviceName(a)} with ${business}`,
        events: [{
            uid: `${a.id}@afroallure.co`,
            start: a.start,
            end: a.end,
            summary: `${serviceName(a)} with ${business}`,
            description: `Reschedule or cancel: ${SITE_URL}/appointment/${a.id}/business/${businessId}/reschedule`,
            location: location !== 'No business address' ? location : undefined,
            status: a.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED',
        }],
    })
}
