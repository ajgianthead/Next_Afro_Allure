// "Openings this week" — turning free time into a short list of bookable
// start times for a shareable graphic. Pure.

export interface OpeningDay {
    /** yyyy-mm-dd (business timezone) */
    date: string
    /** e.g. "10:00 AM" */
    times: string[]
}

/**
 * Non-overlapping start times that fit a service of `minutes` inside free
 * windows (ISO pairs, already in the business timezone), at most `cap`.
 * Starts are rounded up to the next quarter hour.
 */
export function startTimesInWindows(windows: [string, string][], minutes: number, cap = 4): Date[] {
    if (!(minutes > 0)) return []
    const quarter = 15 * 60000
    const out: Date[] = []
    for (const [from, to] of windows) {
        let start = Math.ceil(Date.parse(from) / quarter) * quarter
        const end = Date.parse(to)
        while (start + minutes * 60000 <= end && out.length < cap) {
            out.push(new Date(start))
            start += Math.max(minutes, 60) * 60000
        }
        if (out.length >= cap) break
    }
    return out
}

/** "Mon 3/4" style labels with a few times each, for the caption. */
export function openingsCaption(businessName: string, days: { label: string; times: string[] }[], link: string): string {
    const lines = days.filter(d => d.times.length).map(d => `${d.label}: ${d.times.join(', ')}`)
    if (!lines.length) return `${businessName} is fully booked right now — join the waitlist at ${link}`
    return [`Openings this week ✨`, '', ...lines, '', `Book now: ${link}`].join('\n')
}

/** How times are shown: open windows, every start time, or a few spaced-out ones. */
export type TimesMode = 'windows' | 'every' | 'few'

/** One service's bookable start times, in minutes from midnight (business timezone). */
export interface ServiceStarts {
    id: string
    name: string
    /** The service's shortest length. */
    minutes: number
    days: { date: string; starts: number[] }[]
}

/** 600 → "10 AM", 810 → "1:30 PM". */
export function timeLabel(minutes: number): string {
    const m = ((minutes % 1440) + 1440) % 1440
    const h = Math.floor(m / 60)
    const mm = m % 60
    return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}

/** "10 AM – 2 PM", or "10 – 11:30 AM" when both ends are in the same half of the day. */
export function windowLabel(from: number, to: number): string {
    const a = timeLabel(from), b = timeLabel(to)
    return a.slice(-2) === b.slice(-2) && to - from < 720 ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`
}

/** The stretches of time the given start times (each `minutes` long) cover, joined where they touch. */
export function joinWindows(slots: { start: number; minutes: number }[]): [number, number][] {
    const out: [number, number][] = []
    for (const s of [...slots].sort((a, b) => a.start - b.start)) {
        const end = s.start + s.minutes
        const last = out[out.length - 1]
        if (last && s.start <= last[1]) last[1] = Math.max(last[1], end)
        else out.push([s.start, end])
    }
    return out
}

/** At most `cap` starts, at least `spacing` minutes apart. */
function spaced(starts: number[], spacing: number, cap: number): number[] {
    const out: number[] = []
    for (const t of starts) {
        if (out.length >= cap) break
        if (!out.length || t >= out[out.length - 1] + spacing) out.push(t)
    }
    return out
}

/**
 * The days and times for the graphic, for any number of services.
 * Windows join every service's open time. Start times for 2–3 services carry
 * ¹ ² ³ marks; past that the marks stop being readable, so a time shows when
 * any of the services fits and `varies` says not every time suits every one.
 */
export function buildOpenings(services: ServiceStarts[], mode: TimesMode, allServices = false): { days: OpeningDay[]; legend: string; varies: boolean } {
    const names = allServices && services.length > 1 ? 'All services' : services.length > 4 ? `${services.length} services` : services.map(s => s.name).join(', ')
    const dates = Array.from(new Set(services.flatMap(s => s.days.map(d => d.date)))).sort()
    const startsOn = (s: ServiceStarts, date: string) => s.days.find(d => d.date === date)?.starts ?? []
    const few = (s: ServiceStarts, date: string) => spaced(startsOn(s, date), Math.max(s.minutes, 60), 4)

    if (mode === 'windows') {
        const days = dates.map(date => ({
            date,
            times: joinWindows(services.flatMap(s => startsOn(s, date).map(start => ({ start, minutes: s.minutes })))).map(([a, b]) => windowLabel(a, b)),
        })).filter(d => d.times.length)
        return { days, legend: names, varies: services.length > 1 }
    }
    if (services.length <= SERVICE_MARKS.length) {
        const merged = mergeOpenings(services.map(s => ({
            name: s.name,
            days: s.days.map(d => ({ date: d.date, times: (mode === 'every' ? d.starts : few(s, d.date)).map(timeLabel) })).filter(d => d.times.length),
        })), mode === 'every' ? Infinity : 3)
        return { ...merged, varies: false }
    }
    const days = dates.map(date => {
        const union = Array.from(new Set(services.flatMap(s => startsOn(s, date)))).sort((a, b) => a - b)
        return { date, times: (mode === 'every' ? union : spaced(union, 60, 4)).map(timeLabel) }
    }).filter(d => d.times.length)
    return { days, legend: names, varies: true }
}

/** ¹ ² ³: marks a time that's open for only some of the services shown. */
export const SERVICE_MARKS = ['¹', '²', '³'] as const

/**
 * Openings for up to 3 services in one graphic. A time open for every service
 * shows plainly; any other time carries the marks of the services it suits.
 * At most `cap` times a day, preferring times that suit every service.
 * Times are "10 AM" / "1:30 PM" in the business's timezone.
 */
export function mergeOpenings(perService: { name: string; days: OpeningDay[] }[], cap = 3): { days: OpeningDay[]; legend: string } {
    const list = perService.slice(0, SERVICE_MARKS.length)
    if (list.length <= 1) return { days: list[0]?.days ?? [], legend: list[0]?.name ?? '' }
    const minutes = (t: string) => {
        const m = /^(\d{1,2})(?::(\d\d))?\s*(AM|PM)$/i.exec(t.trim())
        if (!m) return 0
        const h = Number(m[1]) % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0)
        return h * 60 + Number(m[2] ?? 0)
    }
    const dates = Array.from(new Set(list.flatMap(s => s.days.map(d => d.date)))).sort()
    const days: OpeningDay[] = []
    for (const date of dates) {
        const fitsBy = new Map<string, number[]>()
        list.forEach((s, i) => (s.days.find(d => d.date === date)?.times ?? []).forEach(t => fitsBy.set(t, [...(fitsBy.get(t) ?? []), i])))
        const all = [...fitsBy.entries()].map(([t, who]) => ({ t, who, every: who.length === list.length }))
        const chosen = [...all.filter(x => x.every), ...all.filter(x => !x.every).sort((a, b) => minutes(a.t) - minutes(b.t))]
            .slice(0, cap)
            .sort((a, b) => minutes(a.t) - minutes(b.t))
        if (chosen.length) days.push({ date, times: chosen.map(x => (x.every ? x.t : `${x.t}${x.who.map(i => SERVICE_MARKS[i]).join('')}`)) })
    }
    return { days, legend: list.map((s, i) => `${SERVICE_MARKS[i]} ${s.name}`).join('  ') }
}
