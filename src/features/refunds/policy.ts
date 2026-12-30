// A business's refund and cancellation policy (Booking settings → Refunds &
// cancellations), and what happens to the money when an appointment is
// cancelled. Pure: the cancel page, the cancel action, the refund panel, the
// settings screen, the booking page and the website all use it, so they agree.
//
// Money is in cents. "Paid" is what the client paid online (deposit and any
// prepaid balance); cash is never refunded through Stripe.

export type PolicyPreset = 'nonrefundable' | 'flexible' | 'standard' | 'strict' | 'tiered' | 'credit'

export interface RefundTier {
    /** At least this many hours before the appointment… */
    hours: number
    /** …the client gets this percent of what they paid back. */
    percent: number
}

export interface RefundPolicy {
    preset: PolicyPreset | 'custom'
    /** Notice windows, most notice first. Less notice than the last tier: nothing back. */
    tiers: RefundTier[]
    /** How refunds are paid: to the card, or as credit toward a rebooking. */
    payout: 'cash' | 'credit'
    /** Days a credit can be used for. */
    creditDays: number
    /** Part of each refund the business keeps to cover card processing. */
    keepFee: { kind: 'none' | 'flat' | 'percent'; value: number }
    /** Charged to the saved card when the client cancels with less notice than the last tier: a percent of the service price (0 = off). */
    lateCancelPercent: number
    /** Reschedules allowed (moving the deposit), and how close to the appointment (hours). */
    reschedules: { max: number; minHours: number }
    /** Anything else clients should know, in the business's words. */
    notes: string
}

export interface PresetInfo {
    id: PolicyPreset
    name: string
    summary: string
    /** Needs Growth. */
    growth: boolean
    policy: Omit<RefundPolicy, 'notes'>
}

const base = { payout: 'cash' as const, creditDays: 60, keepFee: { kind: 'none' as const, value: 0 }, lateCancelPercent: 0 }

export const PRESETS: PresetInfo[] = [
    { id: 'nonrefundable', name: 'Non-refundable deposit', summary: 'Deposits are never refunded. One free reschedule up to 48 hours before.', growth: false,
        policy: { ...base, preset: 'nonrefundable', tiers: [], reschedules: { max: 1, minHours: 48 } } },
    { id: 'flexible', name: 'Flexible', summary: 'Full refund if cancelled at least 24 hours before.', growth: false,
        policy: { ...base, preset: 'flexible', tiers: [{ hours: 24, percent: 100 }], reschedules: { max: 3, minHours: 24 } } },
    { id: 'standard', name: 'Standard', summary: 'Full refund at least 48 hours before; the deposit is kept after that.', growth: false,
        policy: { ...base, preset: 'standard', tiers: [{ hours: 48, percent: 100 }], reschedules: { max: 2, minHours: 48 } } },
    { id: 'strict', name: 'Strict', summary: 'Full refund at least 7 days before; nothing back after that.', growth: false,
        policy: { ...base, preset: 'strict', tiers: [{ hours: 168, percent: 100 }], reschedules: { max: 1, minHours: 72 } } },
    { id: 'tiered', name: 'Tiered', summary: '100% back 7+ days before, 50% back 3 to 7 days before, nothing within 3 days.', growth: true,
        policy: { ...base, preset: 'tiered', tiers: [{ hours: 168, percent: 100 }, { hours: 72, percent: 50 }], reschedules: { max: 2, minHours: 72 } } },
    { id: 'credit', name: 'Credit instead of cash', summary: 'Cancel at least 48 hours before and your payment becomes credit toward a new booking (60 days).', growth: true,
        policy: { ...base, preset: 'credit', payout: 'credit', tiers: [{ hours: 48, percent: 100 }], reschedules: { max: 2, minHours: 48 } } },
]

export const presetPolicy = (id: PolicyPreset): RefundPolicy => ({ ...PRESETS.find(p => p.id === id)!.policy, notes: '' })

const num = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}

/** A saved policy (business_policies.refund_policy), checked. Null when the business hasn't chosen one (refunds stay manual). */
export function parseRefundPolicy(raw: unknown): RefundPolicy | null {
    const r = raw as Record<string, any> | null
    if (!r || typeof r !== 'object' || !Array.isArray(r.tiers)) return null
    const tiers = (r.tiers as unknown[])
        .map(t => ({ hours: num((t as any)?.hours, 1, 24 * 90, -1), percent: num((t as any)?.percent, 1, 100, -1) }))
        .filter(t => t.hours > 0 && t.percent > 0)
        .sort((a, b) => b.hours - a.hours)
        .slice(0, 4)
    const keepKind = ['none', 'flat', 'percent'].includes(r.keepFee?.kind) ? r.keepFee.kind : 'none'
    return {
        preset: PRESETS.some(p => p.id === r.preset) ? r.preset : 'custom',
        tiers,
        payout: r.payout === 'credit' ? 'credit' : 'cash',
        creditDays: num(r.creditDays, 7, 365, 60),
        keepFee: { kind: keepKind, value: keepKind === 'none' ? 0 : num(r.keepFee?.value, 0, keepKind === 'percent' ? 20 : 5000, 0) },
        lateCancelPercent: num(r.lateCancelPercent, 0, 100, 0),
        reschedules: { max: num(r.reschedules?.max, 0, 10, 2), minHours: num(r.reschedules?.minHours, 0, 24 * 30, 48) },
        notes: typeof r.notes === 'string' ? r.notes.slice(0, 1000) : '',
    }
}

/** A problem with a policy the business is saving, or null. */
export function refundPolicyProblem(p: RefundPolicy, plan: 'STARTER' | 'GROWTH'): string | null {
    for (let i = 1; i < p.tiers.length; i++) {
        if (p.tiers[i].hours >= p.tiers[i - 1].hours) return 'Each window needs less notice than the one before it.'
        if (p.tiers[i].percent > p.tiers[i - 1].percent) return 'Less notice can’t give more money back.'
    }
    if (plan !== 'GROWTH') {
        if (p.tiers.length > 1) return 'More than one refund window comes with Growth.'
        if (p.payout === 'credit') return 'Refunding as credit comes with Growth.'
        if (p.keepFee.kind !== 'none') return 'Keeping a processing fee comes with Growth.'
        if (p.lateCancelPercent > 0) return 'A late cancellation fee comes with Growth.'
    }
    return null
}

/** Which Growth features a policy uses (for the silent keep rule: a policy already saved keeps working). */
export function policyUsesGrowth(p: RefundPolicy): boolean {
    return p.tiers.length > 1 || p.payout === 'credit' || p.keepFee.kind !== 'none' || p.lateCancelPercent > 0
}

/** Why a policy can't be saved on this plan, or null. The policy saved now stays as is on Starter (silent keep rule). */
export function refundPolicySaveProblem(value: RefundPolicy | null, saved: RefundPolicy | null, growth: boolean): string | null {
    if (!value) return null
    if (!growth && saved && JSON.stringify(value) === JSON.stringify(saved) && policyUsesGrowth(saved)) return null
    return refundPolicyProblem(value, growth ? 'GROWTH' : 'STARTER')
}

export interface CancellationOutcome {
    /** Percent of what was paid that comes back (before the processing fee). */
    percent: number
    /** Paid online and refundable through Stripe. */
    paidCents: number
    /** Back to the client: cash to their card, or credit. */
    refundCents: number
    payout: 'cash' | 'credit'
    /** Kept by the business as the processing fee. */
    feeKeptCents: number
    /** Kept by the business in total (not refunded). */
    keptCents: number
    /** Late cancellation fee to charge to the saved card. */
    lateFeeCents: number
    /** Hours of notice given. */
    noticeHours: number
    /** For the client, in one sentence. */
    explanation: string
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`
const hoursText = (h: number) => (h % 24 === 0 ? `${h / 24} day${h === 24 ? '' : 's'}` : `${h} hour${h === 1 ? '' : 's'}`)

/**
 * What happens to the money when an appointment is cancelled.
 * `by: 'business'` always refunds everything (no fee kept, no late fee).
 */
export function cancellationOutcome(policy: RefundPolicy, input: {
    startISO: string
    cancelledAtISO: string
    paidCents: number
    servicePriceCents: number
    by: 'client' | 'business'
    /** The late cancellation fee agreed at booking; replaces the percent of the service price. */
    agreedLateFeeCents?: number
}): CancellationOutcome {
    const paid = Math.max(0, Math.round(input.paidCents))
    const noticeHours = Math.max(0, (Date.parse(input.startISO) - Date.parse(input.cancelledAtISO)) / 3_600_000)
    if (input.by === 'business') {
        return { percent: 100, paidCents: paid, refundCents: paid, payout: 'cash', feeKeptCents: 0, keptCents: 0, lateFeeCents: 0, noticeHours,
            explanation: paid ? `You'll get the full ${usd(paid)} back, because the appointment was cancelled by the business.` : 'Nothing was paid online, so there is nothing to refund.' }
    }
    const tier = policy.tiers.find(t => noticeHours >= t.hours)
    const percent = tier?.percent ?? 0
    const gross = Math.round(paid * percent / 100)
    const fee = gross <= 0 || policy.keepFee.kind === 'none' ? 0
        : policy.keepFee.kind === 'flat' ? Math.min(gross, policy.keepFee.value)
            : Math.min(gross, Math.round(gross * policy.keepFee.value / 100))
    const refund = gross - fee
    const lastTier = policy.tiers[policy.tiers.length - 1]
    const lateFee = !tier && policy.lateCancelPercent > 0
        ? input.agreedLateFeeCents ?? Math.round(input.servicePriceCents * policy.lateCancelPercent / 100)
        : 0
    const where = policy.payout === 'credit' ? 'as credit toward a new booking' : 'to your card'
    let explanation: string
    if (!paid) explanation = lateFee ? `Cancelling now means a ${usd(lateFee)} late cancellation fee on your saved card.` : 'Nothing was paid online, so there is nothing to refund.'
    else if (refund > 0) explanation = `You'll get ${usd(refund)} back ${where}${percent < 100 ? ` (${percent}% for cancelling at least ${hoursText(tier!.hours)} ahead)` : ''}${fee ? `, after a ${usd(fee)} processing fee` : ''}.`
    else if (!policy.tiers.length) explanation = `Your ${usd(paid)} deposit is non-refundable, so it won't be returned.`
    else explanation = `Cancelling less than ${hoursText(lastTier.hours)} ahead means your ${usd(paid)} payment is kept.`
    if (paid && lateFee) explanation += ` A ${usd(lateFee)} late cancellation fee will also be charged to your saved card.`
    return { percent, paidCents: paid, refundCents: refund, payout: policy.payout, feeKeptCents: fee, keptCents: paid - refund, lateFeeCents: lateFee, noticeHours, explanation }
}

/** The policy as short lines for clients: booking page, website, emails. */
/** `deposit`: the deposit in cents, `true` when there's a deposit of unknown size, null without one. */
export function policyLines(p: RefundPolicy, deposit: number | true | null): string[] {
    const depositCents = deposit === true ? null : deposit
    const lines: string[] = []
    const thing = deposit ? 'your deposit' : 'what you paid'
    const where = p.payout === 'credit' ? `as credit toward a new booking (good for ${p.creditDays} days)` : 'back to your card'
    if (!p.tiers.length) lines.push(depositCents ? `Deposits (${usd(depositCents)}) are non-refundable.` : deposit ? 'Deposits are non-refundable.' : 'Payments are non-refundable.')
    else {
        p.tiers.forEach((t, i) => {
            lines.push(`Cancel at least ${hoursText(t.hours)} before: ${t.percent === 100 ? `all of ${thing}` : `${t.percent}% of ${thing}`} ${i === 0 ? where : 'back'}.`)
        })
        lines.push(`Less than ${hoursText(p.tiers[p.tiers.length - 1].hours)} before: ${thing} is kept.`)
    }
    if (p.keepFee.kind === 'flat' && p.keepFee.value) lines.push(`A ${usd(p.keepFee.value)} processing fee is kept from refunds.`)
    if (p.keepFee.kind === 'percent' && p.keepFee.value) lines.push(`A ${p.keepFee.value}% processing fee is kept from refunds.`)
    if (p.lateCancelPercent) lines.push(`Late cancellations are charged ${p.lateCancelPercent}% of the service price to your saved card.`)
    lines.push(p.reschedules.max
        ? `Reschedule up to ${p.reschedules.max} time${p.reschedules.max === 1 ? '' : 's'}${p.reschedules.minHours ? `, at least ${hoursText(p.reschedules.minHours)} before` : ''}${deposit ? '; your deposit moves with you' : ''}.`
        : 'Online rescheduling isn’t available; contact the business to change your appointment.')
    lines.push('If the business cancels, you get everything back.')
    return lines
}

/** The policy for the website's Policies, Hours & policies and FAQ sections. */
export function policySiteSummary(p: RefundPolicy, hasDeposit: boolean): {
    cancel: { text: string; short: string }
    reschedule: { text: string; short: string }
    /** Its own item (and fee card) when the policy charges one. */
    lateCancel: { text: string; amount: string } | null
    /** The business's own words, shown as "Good to know". */
    notes: string | null
    lines: string[]
} {
    const first = p.tiers[0]
    const last = p.tiers[p.tiers.length - 1]
    const thing = hasDeposit ? 'your deposit' : 'your payment'
    const credit = p.payout === 'credit'
    const back = credit ? `as credit toward your next booking (good for ${p.creditDays} days)` : 'back'
    const cancel = !first
        ? { text: `${hasDeposit ? 'Deposits are' : 'Payments are'} non-refundable if you cancel.`, short: 'Non-refundable' }
        : p.tiers.length === 1
            ? {
                text: `Cancel at least ${hoursText(first.hours)} before your appointment to get ${first.percent === 100 ? thing : `${first.percent}% of ${thing}`} ${back}. With less notice, ${thing} is kept.`,
                short: credit ? `Credit if you cancel ${hoursText(first.hours)} ahead` : first.percent === 100 ? `Free cancellation ${hoursText(first.hours)} ahead` : `${first.percent}% back ${hoursText(first.hours)} ahead`,
            }
            : {
                text: `Cancel at least ${hoursText(first.hours)} ahead for ${first.percent}% ${back}; ${p.tiers.slice(1).map(t => `${t.percent}% at least ${hoursText(t.hours)} ahead`).join('; ')}. With less than ${hoursText(last.hours)}' notice, nothing comes back.`,
                short: `${credit ? 'Credit' : 'Refunds'} up to ${hoursText(first.hours)} ahead`,
            }
    if (first && p.keepFee.kind === 'flat' && p.keepFee.value) cancel.text += ` A ${usd(p.keepFee.value)} processing fee is kept from refunds.`
    if (first && p.keepFee.kind === 'percent' && p.keepFee.value) cancel.text += ` A ${p.keepFee.value}% processing fee is kept from refunds.`
    cancel.text += ' If we cancel, you get everything back.'
    const lateCancel = p.lateCancelPercent && last
        ? { text: `Cancelling less than ${hoursText(last.hours)} before your appointment: ${p.lateCancelPercent}% of the service price is charged to the card you save when booking.`, amount: `${p.lateCancelPercent}%` }
        : null
    const reschedule = p.reschedules.max
        ? { text: `Reschedule up to ${p.reschedules.max} time${p.reschedules.max === 1 ? '' : 's'}${p.reschedules.minHours ? `, at least ${hoursText(p.reschedules.minHours)} before` : ''}.${hasDeposit ? ' Your deposit moves with you.' : ''}`, short: `Reschedule ${p.reschedules.minHours ? `${hoursText(p.reschedules.minHours)} ahead` : 'online'}` }
        : { text: 'Contact us to change your appointment.', short: 'Changes by request' }
    return { cancel, reschedule, lateCancel, notes: p.notes.trim() || null, lines: policyLines(p, hasDeposit ? true : null) }
}
