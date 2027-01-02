// Working hours as the app shows them. Times are minutes from midnight.

import { DateTime } from 'luxon'
import { clock } from './format'
import type { Hours, Span } from './types'

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** 540 is "9:00 AM", 1440 is "Midnight". */
export const minuteClock = (m: number) => (m >= 1440 ? 'Midnight' : clock(DateTime.fromObject({ year: 2027, month: 1, day: 4, hour: Math.floor(m / 60), minute: m % 60 }, { zone: 'utc' })))
export const spanText = ([a, b]: Span) => `${minuteClock(a)} to ${minuteClock(b)}`
const same = (a: Span, b: Span) => a[0] === b[0] && a[1] === b[1]

/** Whether a date is off, and its breaks. */
export function planFor(h: Hours, d: DateTime) {
  const week = h.week[d.weekday - 1], changed = h.dates.find(x => x.date === d.toISODate())
  const hours = changed?.hours ?? (week.working ? week.hours : [])
  // Breaks that aren't the day's usual ones were blocked for this date.
  return { off: hours.length === 0, breaks: (changed?.breaks ?? week.breaks).map(span => ({ span, blocked: !week.breaks.some(u => same(u, span)) })) }
}

/** What's different about a changed date, in words. */
export function changeText(h: Hours, x: Hours['dates'][number]) {
  const usual = h.week[DateTime.fromISO(x.date).weekday - 1]
  if (x.hours?.length === 0) return 'Day off'
  const added = (x.breaks ?? []).filter(b => !usual.breaks.some(u => same(u, b)))
  return [
    x.hours ? `Open ${x.hours.map(spanText).join(', ')}` : '',
    added.length ? `Blocked ${added.map(spanText).join(', ')}` : x.breaks && x.breaks.length < usual.breaks.length ? 'Fewer breaks' : '',
  ].filter(Boolean).join('. ') || 'Same as usual'
}
