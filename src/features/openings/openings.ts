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
