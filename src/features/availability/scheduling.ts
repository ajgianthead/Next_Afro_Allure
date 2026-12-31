// Scheduling rules (Booking settings → Scheduling): how start times are
// offered and what limits a day. Pure: the booking page, the reschedule page,
// the server checks, the settings preview and the Day Timeline all resolve
// these the same way and hand them to the slot engine (slots.ts).
//
// Times of day are "HH:mm" in the business's timezone. Durations are minutes.

import { gridKey, parseStyleOptions } from '@/features/services/pricing'

export type GapSetting =
    | { kind: 'auto' }
    | { kind: 'option'; serviceId: string; sizeId?: string | null; lengthId?: string | null }
    | { kind: 'minutes'; minutes: number }

export interface LongStyleRule {
    /** Applies to bookings longer than this many minutes… */
    overMinutes: number
    /** …which may only start at these times ("HH:mm"). */
    startTimes: string[]
}

export interface SchedulingSettings {
    /** 'open': start times on an interval (smart or not). 'fixed': only the set start times. */
    mode: 'open' | 'fixed'
    /** Minutes between offered start times (Open times). */
    stepMinutes: number
    /** Smart scheduling: hide starts that would leave a gap too small to book. */
    smart: boolean
    /** The smallest gap worth keeping. */
    gap: GapSetting
    /** Always offered when the booking fits and the day isn't full, even when smart scheduling would hide them (Growth). */
    alwaysOffer: string[]
    /** Set start times (mode 'fixed'). */
    fixedTimes: string[]
    /** No appointment ends after this ("HH:mm"), or null. */
    finishBy: string | null
    /** No appointment starts after this ("HH:mm"), or null. */
    lastStart: string | null
    /** Long-style rules (Growth). */
    longRules: LongStyleRule[]
    /** Most appointments per day / week (Mon–Sun) / month, counting every appointment. Null = no limit. */
    limits: { day: number | null; week: number | null; month: number | null }
    /** Rest after each appointment, unless the service sets its own. 0 = off. */
    restMinutes: number
}

export const DEFAULT_SCHEDULING: SchedulingSettings = {
    mode: 'open',
    stepMinutes: 15,
    smart: true,
    gap: { kind: 'auto' },
    alwaysOffer: [],
    fixedTimes: [],
    finishBy: null,
    lastStart: null,
    longRules: [],
    limits: { day: null, week: null, month: null },
    restMinutes: 0,
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

export const timeToMinutes = (t: string) => {
    const m = TIME_RE.exec(t)
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}
export const minutesToTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** "9:00 AM", "1:30 PM". */
export function timeLabel(t: string): string {
    const m = timeToMinutes(t)
    if (!Number.isFinite(m)) return t
    const h = Math.floor(m / 60)
    return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

const int = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}
const limit = (v: unknown) => (v === null || v === undefined || v === '' ? null : int(v, 1, 500, NaN) || null)
const times = (v: unknown, max = 24): string[] =>
    Array.from(new Set((Array.isArray(v) ? v : []).filter((t): t is string => typeof t === 'string' && TIME_RE.test(t))))
        .sort((a, b) => timeToMinutes(a) - timeToMinutes(b))
        .slice(0, max)
const timeOrNull = (v: unknown) => (typeof v === 'string' && TIME_RE.test(v) ? v : null)

/** Saved settings (business_policies.scheduling), checked. Null/missing = the defaults (smart, every 15 minutes). */
export function parseScheduling(raw: unknown): SchedulingSettings {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
    const g = r.gap ?? {}
    const gap: GapSetting = g.kind === 'minutes'
        ? { kind: 'minutes', minutes: int(g.minutes, 0, 24 * 60, 60) }
        : g.kind === 'option' && typeof g.serviceId === 'string' && g.serviceId
            ? { kind: 'option', serviceId: g.serviceId, sizeId: typeof g.sizeId === 'string' ? g.sizeId : null, lengthId: typeof g.lengthId === 'string' ? g.lengthId : null }
            : { kind: 'auto' }
    const longRules = (Array.isArray(r.longRules) ? r.longRules : [])
        .map((x: any) => ({ overMinutes: int(x?.overMinutes, 30, 24 * 60, NaN), startTimes: times(x?.startTimes) }))
        .filter((x: LongStyleRule) => Number.isFinite(x.overMinutes) && x.startTimes.length > 0)
        .sort((a: LongStyleRule, b: LongStyleRule) => b.overMinutes - a.overMinutes)
        .slice(0, 5)
    return {
        mode: r.mode === 'fixed' ? 'fixed' : 'open',
        stepMinutes: int(r.stepMinutes, 5, 240, 15),
        smart: r.smart !== false,
        gap,
        alwaysOffer: times(r.alwaysOffer),
        fixedTimes: times(r.fixedTimes),
        finishBy: timeOrNull(r.finishBy),
        lastStart: timeOrNull(r.lastStart),
        longRules,
        limits: { day: limit(r.limits?.day), week: limit(r.limits?.week), month: limit(r.limits?.month) },
        restMinutes: int(r.restMinutes, 0, 240, 0),
    }
}

/** Whether the settings use Growth features. */
export function schedulingUsesGrowth(s: SchedulingSettings): boolean {
    return s.alwaysOffer.length > 0 || s.longRules.length > 0
}

/** Why these settings can't be saved, or null. Growth options already saved stay as they are on Starter. */
export function schedulingProblem(s: SchedulingSettings, saved: SchedulingSettings | null, growth: boolean): string | null {
    if (s.mode === 'fixed' && s.fixedTimes.length === 0) return 'Add at least one start time.'
    if (s.finishBy && s.lastStart && timeToMinutes(s.lastStart) >= timeToMinutes(s.finishBy)) return 'The last start time needs to be before the finish-by time.'
    const { day, week, month } = s.limits
    if (day && week && week < day) return 'The weekly limit can’t be lower than the daily limit.'
    if (week && month && month < week) return 'The monthly limit can’t be lower than the weekly limit.'
    if (day && month && month < day) return 'The monthly limit can’t be lower than the daily limit.'
    if (!growth && schedulingUsesGrowth(s)) {
        const keptSame = saved && JSON.stringify({ a: s.alwaysOffer, l: s.longRules }) === JSON.stringify({ a: saved.alwaysOffer, l: saved.longRules })
        if (!keptSame) return s.longRules.length ? 'Long-style rules come with Growth.' : '“Always offer” times come with Growth.'
    }
    return null
}

// ─── Durations of what clients can book ──────────────────────────────────────

export interface BookableService {
    id: string
    name: string
    length: number
    style_options?: unknown
    /** Rest after this service (minutes); null = the business default. */
    rest_minutes?: number | null
}

export interface BookableOption {
    serviceId: string
    sizeId: string | null
    lengthId: string | null
    /** "Knotless — Small · Waist". */
    label: string
    minutes: number
}

/** Every size/length a client can pick for each service (or the service itself), with its real time. */
export function bookableOptions(services: BookableService[]): BookableOption[] {
    const out: BookableOption[] = []
    for (const s of services) {
        const base = Math.max(0, Math.round(Number(s.length) || 0))
        const options = parseStyleOptions(s.style_options)
        if (!options) {
            if (base > 0) out.push({ serviceId: s.id, sizeId: null, lengthId: null, label: s.name, minutes: base })
            continue
        }
        const sizes = options.sizes.length ? options.sizes : [null]
        const lengths = options.lengths.length ? options.lengths : [null]
        for (const size of sizes) {
            for (const len of lengths) {
                const cell = options.grid[gridKey(size?.id, len?.id)]
                if (!cell?.available) continue
                const minutes = base + cell.extraMinutes
                if (minutes <= 0) continue
                out.push({
                    serviceId: s.id,
                    sizeId: size?.id ?? null,
                    lengthId: len?.id ?? null,
                    label: [s.name, [size?.label, len?.label].filter(Boolean).join(' · ')].filter(Boolean).join(' — '),
                    minutes,
                })
            }
        }
    }
    return out.sort((a, b) => a.minutes - b.minutes)
}

/** "2h", "4h 30m", "45m". */
export function durationLabel(minutes: number): string {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`
}

/** The gap setting in minutes, and what it means (for the settings screen). */
export function resolveGap(s: SchedulingSettings, services: BookableService[]): { minutes: number; label: string; fellBack: boolean } {
    const options = bookableOptions(services)
    const shortest = options[0]
    const auto = { minutes: shortest?.minutes ?? 60, label: shortest ? `${shortest.label}, ${durationLabel(shortest.minutes)}` : '1h', fellBack: false }
    if (s.gap.kind === 'minutes') return { minutes: s.gap.minutes, label: durationLabel(s.gap.minutes), fellBack: false }
    if (s.gap.kind === 'option') {
        const g = s.gap
        const match = options.find(o => o.serviceId === g.serviceId && (o.sizeId ?? null) === (g.sizeId ?? null) && (o.lengthId ?? null) === (g.lengthId ?? null))
        if (match) return { minutes: match.minutes, label: `${match.label}, ${durationLabel(match.minutes)}`, fellBack: false }
        return { ...auto, fellBack: true }
    }
    return auto
}

/** Rest after a booking of this service. */
export function restFor(s: SchedulingSettings, service: { rest_minutes?: number | null } | null | undefined): number {
    const own = service?.rest_minutes
    return own === null || own === undefined ? s.restMinutes : Math.max(0, Math.min(240, Math.round(Number(own) || 0)))
}

// ─── What the slot engine takes ──────────────────────────────────────────────

export interface SlotRules {
    mode: 'open' | 'fixed'
    stepMinutes: number
    smart: boolean
    minGapMinutes: number
    /** Minutes after local midnight. */
    alwaysOffer: number[]
    fixedTimes: number[]
    finishBy: number | null
    lastStart: number | null
    longRules: { overMinutes: number; startTimes: number[] }[]
    limits: { day: number | null; week: number | null; month: number | null }
    /** Rest after the booking being placed. */
    restAfterMinutes: number
}

export function slotRules(s: SchedulingSettings, opts: { services: BookableService[]; restAfterMinutes: number }): SlotRules {
    const toMins = (list: string[]) => list.map(timeToMinutes).filter(Number.isFinite)
    return {
        mode: s.mode,
        stepMinutes: s.stepMinutes,
        smart: s.smart,
        minGapMinutes: resolveGap(s, opts.services).minutes,
        alwaysOffer: toMins(s.alwaysOffer),
        fixedTimes: toMins(s.fixedTimes),
        finishBy: s.finishBy ? timeToMinutes(s.finishBy) : null,
        lastStart: s.lastStart ? timeToMinutes(s.lastStart) : null,
        longRules: s.longRules.map(r => ({ overMinutes: r.overMinutes, startTimes: toMins(r.startTimes) })),
        limits: s.limits,
        restAfterMinutes: Math.max(0, opts.restAfterMinutes),
    }
}
