// Deals: money off the service price for the services, category or options a
// business picks. Pure (no database), shared by the dashboard, the booking
// page, the website, share openings and the server that books.
//
// Rules:
// - A deal comes off the service price with its options (Quote.styleCents),
//   never off add-ons, supplies or fees.
// - Dates are appointment dates on the business's own calendar.
// - Codes, new-client-only, day/time windows and usage limits are Growth
//   extras. A deal that uses one is skipped while the business isn't on Growth.
// - Deals don't stack with each other, loyalty rewards or referral discounts:
//   the biggest single discount wins (see bestDeal and the booking action).

import { DateTime } from 'luxon'

export type DealKind = 'percent' | 'amount'

export type DealTarget =
    | { type: 'all' }
    | { type: 'services'; serviceIds: string[] }
    | { type: 'category'; categoryIds: string[] }
    /** Option cells of one service, by gridKey ("sizeId|lengthId"). */
    | { type: 'options'; serviceId: string; keys: string[] }

export interface Deal {
    id: string
    name: string
    kind: DealKind
    /** Percent (1-100) or cents off. */
    value: number
    target: DealTarget
    /** ISO dates (inclusive); null = open-ended. */
    startsOn: string | null
    endsOn: string | null
    /** Growth: typed by the client. */
    code: string | null
    /** Growth: first visit only. */
    newClientsOnly: boolean
    /** Growth: 1 = Monday … 7 = Sunday; empty = every day. */
    days: number[]
    /** Growth: "HH:mm" start-time window. */
    fromTime: string | null
    toTime: string | null
    /** Growth: bookings it can be used for; null = no limit. */
    maxUses: number | null
    uses: number
    active: boolean
}

/** What a booking is checked against. */
export interface DealContext {
    serviceId: string
    categoryId?: string | null
    /** gridKey of the chosen size/length (services with options). */
    optionKey?: string | null
    /** Appointment start, in the business's zone. Null = not picked yet (date/time rules are ignored, for display). */
    start?: DateTime | null
    /** Today on the business's calendar (ISO date). */
    today: string
    /** True/false once known; null = unknown (new-client deals don't apply). */
    isNewClient?: boolean | null
    /** Code the client typed, if any. */
    code?: string | null
    /** Business is on Growth (Growth-only rules count only then). */
    growth: boolean
}

export const DEAL_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const UUID = /^[0-9a-f-]{36}$/i

export const normalizeDealCode = (code: unknown) => (typeof code === 'string' ? code.trim().toUpperCase().replace(/\s+/g, '') : '')

function parseTarget(raw: any): DealTarget {
    const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && UUID.test(x)) : [])
    switch (raw?.type) {
        case 'services': return { type: 'services', serviceIds: ids(raw.serviceIds) }
        case 'category': return { type: 'category', categoryIds: ids(raw.categoryIds) }
        case 'options': return {
            type: 'options',
            serviceId: typeof raw.serviceId === 'string' && UUID.test(raw.serviceId) ? raw.serviceId : '',
            keys: Array.isArray(raw.keys) ? raw.keys.filter((k: unknown): k is string => typeof k === 'string' && k.includes('|')).slice(0, 100) : [],
        }
        default: return { type: 'all' }
    }
}

/** A deals row (or an editor draft) as a Deal. */
export function dealFromRow(row: any): Deal {
    const kind: DealKind = row?.kind === 'amount' ? 'amount' : 'percent'
    const value = Math.round(Number(row?.value ?? 0))
    const code = normalizeDealCode(row?.code)
    return {
        id: String(row?.id ?? ''),
        name: String(row?.name ?? '').trim(),
        kind,
        value: Number.isFinite(value) ? value : 0,
        target: parseTarget(row?.target),
        startsOn: typeof (row?.starts_on ?? row?.startsOn) === 'string' && DATE.test(row?.starts_on ?? row?.startsOn) ? (row?.starts_on ?? row?.startsOn) : null,
        endsOn: typeof (row?.ends_on ?? row?.endsOn) === 'string' && DATE.test(row?.ends_on ?? row?.endsOn) ? (row?.ends_on ?? row?.endsOn) : null,
        code: code || null,
        newClientsOnly: !!(row?.new_clients_only ?? row?.newClientsOnly),
        days: Array.isArray(row?.days) ? [...new Set((row.days as unknown[]).map(Number).filter(d => Number.isInteger(d) && d >= 1 && d <= 7))].sort() : [],
        fromTime: TIME.test(row?.from_time ?? row?.fromTime ?? '') ? (row?.from_time ?? row?.fromTime) : null,
        toTime: TIME.test(row?.to_time ?? row?.toTime ?? '') ? (row?.to_time ?? row?.toTime) : null,
        maxUses: Number(row?.max_uses ?? row?.maxUses) > 0 ? Math.round(Number(row?.max_uses ?? row?.maxUses)) : null,
        uses: Math.max(0, Math.round(Number(row?.uses ?? 0)) || 0),
        active: row?.active !== false,
    }
}

/** The deals table columns for a Deal. */
export function dealToRow(deal: Deal) {
    return {
        name: deal.name,
        kind: deal.kind,
        value: deal.value,
        target: deal.target,
        starts_on: deal.startsOn,
        ends_on: deal.endsOn,
        code: deal.code,
        new_clients_only: deal.newClientsOnly,
        days: deal.days,
        from_time: deal.fromTime,
        to_time: deal.toTime,
        max_uses: deal.maxUses,
        active: deal.active,
    }
}

/** Uses a Growth-only rule. */
export function usesGrowthRules(deal: Deal): boolean {
    return !!deal.code || deal.newClientsOnly || deal.days.length > 0 || !!deal.fromTime || !!deal.toTime || deal.maxUses != null
}

/** Why a deal can't be saved, or null. */
export function dealProblem(deal: Deal, growth: boolean): string | null {
    if (!deal.name) return 'Give the deal a name.'
    if (deal.name.length > 80) return 'Keep the name under 80 characters.'
    if (deal.kind === 'percent' && (deal.value < 1 || deal.value > 100)) return 'Percent off must be between 1 and 100.'
    if (deal.kind === 'amount' && deal.value < 1) return 'Enter how much comes off.'
    if (deal.target.type === 'services' && !deal.target.serviceIds.length) return 'Pick at least one service.'
    if (deal.target.type === 'category' && !deal.target.categoryIds.length) return 'Pick a category.'
    if (deal.target.type === 'options' && (!deal.target.serviceId || !deal.target.keys.length)) return 'Pick a service and at least one option.'
    if (deal.startsOn && deal.endsOn && deal.endsOn < deal.startsOn) return 'The end date is before the start date.'
    if (!growth && usesGrowthRules(deal)) return 'Codes, new-client deals, day and time windows and usage limits come with Growth.'
    if (deal.code && !/^[A-Z0-9-]{3,24}$/.test(deal.code)) return 'Codes are 3-24 letters, numbers or dashes.'
    if ((deal.fromTime && !deal.toTime) || (!deal.fromTime && deal.toTime)) return 'Set both times of the window, or neither.'
    if (deal.fromTime && deal.toTime && deal.toTime <= deal.fromTime) return 'The window must end after it starts.'
    return null
}

/** Whether a deal covers this service/option (ignoring dates and rules). */
export function dealTargets(deal: Deal, ctx: Pick<DealContext, 'serviceId' | 'categoryId' | 'optionKey'>): boolean {
    const t = deal.target
    switch (t.type) {
        case 'all': return true
        case 'services': return t.serviceIds.includes(ctx.serviceId)
        case 'category': return !!ctx.categoryId && t.categoryIds.includes(ctx.categoryId)
        case 'options': return t.serviceId === ctx.serviceId && (ctx.optionKey == null ? true : t.keys.includes(ctx.optionKey))
    }
}

/** Whether a deal applies to a booking. Option deals need the chosen option once it's known. */
export function dealApplies(deal: Deal, ctx: DealContext): boolean {
    if (!deal.active || deal.value <= 0) return false
    if (!ctx.growth && usesGrowthRules(deal)) return false
    if (!dealTargets(deal, ctx)) return false
    if (deal.target.type === 'options' && ctx.optionKey == null) return false
    // Over once its last day has passed, even before an appointment date is picked.
    if (deal.endsOn && deal.endsOn < ctx.today) return false
    if (deal.maxUses != null && deal.uses >= deal.maxUses) return false
    if (deal.code && normalizeDealCode(ctx.code) !== deal.code) return false
    if (deal.newClientsOnly && ctx.isNewClient !== true) return false
    if (ctx.start) {
        const day = ctx.start.toISODate()!
        if (deal.startsOn && day < deal.startsOn) return false
        if (deal.endsOn && day > deal.endsOn) return false
        if (deal.days.length && !deal.days.includes(ctx.start.weekday)) return false
        const hm = ctx.start.toFormat('HH:mm')
        if (deal.fromTime && hm < deal.fromTime) return false
        if (deal.toTime && hm >= deal.toTime) return false
    }
    return true
}

/** Cents a deal takes off a service price. */
export function dealDiscountCents(deal: Pick<Deal, 'kind' | 'value'>, priceCents: number): number {
    const price = Math.max(0, Math.round(priceCents))
    const off = deal.kind === 'percent' ? Math.round(price * Math.min(100, deal.value) / 100) : deal.value
    return Math.min(price, Math.max(0, off))
}

/** The applicable deal that saves the most, with its discount. */
export function bestDeal(deals: Deal[], ctx: DealContext, priceCents: number): { deal: Deal; cents: number } | null {
    let best: { deal: Deal; cents: number } | null = null
    for (const deal of deals) {
        if (!dealApplies(deal, ctx)) continue
        const cents = dealDiscountCents(deal, priceCents)
        if (cents > 0 && (!best || cents > best.cents)) best = { deal, cents }
    }
    return best
}

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`

/** "20% off" / "$15 off". */
export const dealAmountText = (deal: Pick<Deal, 'kind' | 'value'>) => (deal.kind === 'percent' ? `${deal.value}% off` : `${money(deal.value)} off`)

function fmtTime(hm: string) {
    const [h, m] = hm.split(':').map(Number)
    const suffix = h < 12 ? 'am' : 'pm'
    const hour = h % 12 || 12
    return m ? `${hour}:${String(m).padStart(2, '0')}${suffix}` : `${hour}${suffix}`
}

/** "Tue–Thu" style weekday text. */
export function daysText(days: number[]): string {
    if (!days.length || days.length === 7) return ''
    const sorted = [...days].sort()
    const consecutive = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1)
    if (consecutive && sorted.length > 2) return `${DEAL_DAY_LABELS[sorted[0] - 1]}–${DEAL_DAY_LABELS[sorted[sorted.length - 1] - 1]}`
    return sorted.map(d => DEAL_DAY_LABELS[d - 1]).join(', ')
}

/** The conditions clients need to know: "New clients · Tue–Thu · 10am–2pm · until Jan 10". */
export function dealConditionsText(deal: Deal): string {
    const parts: string[] = []
    if (deal.newClientsOnly) parts.push('New clients')
    const days = daysText(deal.days)
    if (days) parts.push(days)
    if (deal.fromTime && deal.toTime) parts.push(`${fmtTime(deal.fromTime)}–${fmtTime(deal.toTime)}`)
    const date = (iso: string) => DateTime.fromISO(iso).toFormat('LLL d')
    if (deal.startsOn && deal.endsOn) parts.push(`${date(deal.startsOn)}–${date(deal.endsOn)}`)
    else if (deal.endsOn) parts.push(`until ${date(deal.endsOn)}`)
    else if (deal.startsOn) parts.push(`from ${date(deal.startsOn)}`)
    return parts.join(' · ')
}

/**
 * Deals safe to send to a public page: no code deals (those stay secret until
 * typed), nothing over, nothing switched off. Growth-only rules are dropped
 * deals when the business isn't on Growth.
 */
export function publicDeals(deals: Deal[], opts: { today: string; growth: boolean }): Deal[] {
    return deals.filter(d => d.active && !d.code && !(d.endsOn && d.endsOn < opts.today) && !(d.maxUses != null && d.uses >= d.maxUses) && (opts.growth || !usesGrowthRules(d)))
        .map(d => ({ ...d, uses: 0, maxUses: null }))
}

/**
 * For listings (booking page, website, openings): the deal to badge a service
 * with and its "from" price after it. Date/time rules are ignored (no time
 * picked yet), new-client deals count (shown with their condition). Option
 * deals badge the service when any of its options is covered.
 */
export function listingDeal(deals: Deal[], service: { id: string; category_id?: string | null }, fromCents: number, today: string, growth: boolean): ListingDeal | null {
    let best: ListingDeal | null = null
    for (const deal of deals) {
        if (!dealApplies(deal, { serviceId: service.id, categoryId: service.category_id ?? null, optionKey: deal.target.type === 'options' ? deal.target.keys[0] ?? null : null, today, growth, isNewClient: true })) continue
        const cents = dealDiscountCents(deal, fromCents)
        const partial = deal.target.type === 'options'
        // An option deal covers only some options: badge it, but don't strike the "from" price.
        if (cents > 0 && (!best || (best.partial && !partial) || (best.partial === partial && cents > best.cents))) best = { deal, cents, priceCents: partial ? fromCents : fromCents - cents, partial }
    }
    return best
}

export interface ListingDeal {
    deal: Deal
    cents: number
    /** Price to show after the deal ("from" price when partial). */
    priceCents: number
    /** Only some options are on deal. */
    partial: boolean
}

/** Badge text for a listing: "20% off", "20% off some options", plus conditions. */
export function listingBadge(l: ListingDeal): { label: string; detail: string } {
    return { label: l.partial ? `${dealAmountText(l.deal)} some options` : dealAmountText(l.deal), detail: [l.deal.name, dealConditionsText(l.deal)].filter(Boolean).join(' · ') }
}
