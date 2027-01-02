// Words, money and times. Times are always the business's own time zone, so the
// app matches the website even when the phone is somewhere else.

import { DateTime, Settings } from 'luxon'
import type { Appointment, AppointmentDetail, StyleOptions, Service } from './types'

Settings.defaultLocale = 'en-US'

export const at = (iso: string, tz: string) => DateTime.fromISO(iso, { zone: tz })
export const nowIn = (tz: string) => DateTime.now().setZone(tz)
export const clock = (d: DateTime) => d.toFormat('h:mm a')
export const timeRange = (a: { start: string; end: string }, tz: string) => `${clock(at(a.start, tz))} to ${clock(at(a.end, tz))}`
/** "Today", "Tomorrow", or "Friday, January 8" (with the year when it isn't this one). */
export function dayName(d: DateTime) {
  const today = nowIn(d.zoneName ?? 'utc').startOf('day')
  const days = Math.round(d.startOf('day').diff(today, 'days').days)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return d.toFormat(d.year === today.year ? 'cccc, LLLL d' : 'cccc, LLLL d, yyyy')
}

export function money(cents: number, always = false) {
  const whole = cents % 100 === 0 && !always
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })
}

export function duration(minutes: number) {
  const m = Math.max(0, Math.round(minutes)), h = Math.floor(m / 60), r = m % 60
  return [h ? `${h} hr` : '', r || !h ? `${r} min` : ''].filter(Boolean).join(' ')
}

/** "Just now", "12 minutes ago", then the clock time. For things on the day they're listed under. */
export function ago(d: DateTime, now: DateTime) {
  const mins = Math.max(0, Math.floor(now.diff(d, 'minutes').minutes))
  if (mins < 1) return 'Just now'
  if (mins < 60) return mins === 1 ? '1 minute ago' : `${mins} minutes ago`
  return clock(d)
}
/** "Today", "Yesterday", or "Friday, January 8". */
export const dayBefore = (d: DateTime, now: DateTime) => (d.hasSame(now.minus({ days: 1 }), 'day') ? 'Yesterday' : dayName(d))

/** "in 25 minutes", "now", "started 10 min ago". */
export function untilStart(start: DateTime, now: DateTime) {
  const mins = Math.round(start.diff(now, 'minutes').minutes)
  if (mins === 0) return 'starting now'
  return mins > 0 ? `in ${duration(mins)}` : `started ${duration(-mins)} ago`
}

export const fullName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`.trim() || 'Client'
export const initials = (c: { firstName: string; lastName: string }) => ((c.firstName[0] ?? '') + (c.lastName[0] ?? '')).toUpperCase() || '?'
export const phoneLink = (phone: string) => phone.replace(/[^\d+]/g, '')

/** Cancelled and declined ones come off the schedule, as on the website. */
export const isOff = (a: { status: Appointment['status'] }) => a.status === 'CANCELLED' || a.status === 'DENIED'
/** On the schedule, and not a request still waiting for an answer. */
export const isBooked = (a: Appointment) => !isOff(a) && !a.requestExpiresAt

export function statusPill(a: Appointment | AppointmentDetail): { label: string; tone: 'green' | 'gold' | 'grey' | 'coral' | 'ink' } {
  if (a.requestExpiresAt) return { label: 'Waiting for your answer', tone: 'coral' }
  switch (a.status) {
    case 'CONFIRMED': return { label: 'Confirmed', tone: 'green' }
    case 'PENDING': return { label: 'Not confirmed yet', tone: 'gold' }
    case 'PROCESSING': return { label: 'Payment processing', tone: 'gold' }
    case 'COMPLETED': return { label: 'Completed', tone: 'ink' }
    case 'CANCELLED': return { label: 'Cancelled', tone: 'grey' }
    case 'DENIED': return { label: 'Declined', tone: 'grey' }
    case 'REFUNDED': return { label: 'Refunded', tone: 'grey' }
    case 'NO_SHOW': return { label: 'No-show', tone: 'coral' }
    default: return { label: 'Not finished', tone: 'gold' }
  }
}

/** Price and time to show while booking. The website works out the real price again when it's saved. */
export function quote(service: Service, pick: { sizeId: string | null; lengthId: string | null; addHair: boolean }, addonIds: string[]) {
  const extras = service.addons.filter(a => addonIds.includes(a.id)).reduce((n, a) => n + a.priceCents, 0)
  const o = service.styleOptions
  if (!o) return { cents: service.priceCents + extras, minutes: service.minutes }
  const cell = styleCell(o, pick.sizeId, pick.lengthId)
  if (!cell) return null
  return { cents: cell.price + (o.hair.mode === 'optional' && pick.addHair ? o.hair.price : 0) + extras, minutes: service.minutes + cell.extraMinutes }
}

export function styleCell(o: StyleOptions, sizeId: string | null, lengthId: string | null) {
  const cell = o.grid[`${sizeId ?? ''}|${lengthId ?? ''}`]
  return cell?.available ? cell : null
}

/** "1.2.0" is older than "1.10.0". */
export function isOlder(version: string, than: string) {
  const a = version.split('.').map(Number), b = than.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0)
  return false
}

/** The address for every appointment between two moments. */
export const rangePath = (from: DateTime, to: DateTime) =>
  `/appointments?from=${encodeURIComponent(from.toUTC().toISO()!)}&to=${encodeURIComponent(to.toUTC().toISO()!)}`

/** The lowest price someone could pay for a service. */
export function priceFrom(s: Service) {
  const open = Object.values(s.styleOptions?.grid ?? {}).filter(c => c.available).map(c => c.price)
  return open.length ? Math.min(...open) : s.priceCents
}

/** "$85.50" or "85.5" to 8550. Null when it isn't an amount. */
export function toCents(text: string) {
  const clean = text.replace(/[$,\s]/g, '')
  return /^\d+(\.\d{0,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null
}
