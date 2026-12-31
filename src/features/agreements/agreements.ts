// What a client agrees to when they book, and the record kept of it. Pure:
// the booking page shows these items, and the server rebuilds them from the
// database (never trusting the browser's wording) and saves exactly what was
// shown with when and from where (appointments.agreements). The record is
// also emailed to the client with their confirmation (E-SIGN: a copy they keep).
//
// Required: the business's policy, the card authorization (when a card is
// saved for fees), AfroAllure's Terms and Privacy Policy, 18+ or a guardian
// booking (the business can turn this off), and the business's own waiver
// when it has one. Optional and unticked: photo consent. Text messages have
// their own separate checkbox and are never required.

import { parseRefundPolicy, policyLines, type RefundPolicy } from '@/features/refunds/policy'
import { noShowFeeCents, parseNoShowFee } from '@/features/noShowFees/noShowFee'

export interface AgreementSettings {
    /** Clients agree the price can change if the service changes at the appointment. On by default. */
    priceChange: { enabled: boolean; text: string }
    requireAge: boolean
    photoConsent: boolean
    waiver: { enabled: boolean; title: string; text: string }
}

/** {business} is replaced with the business's name. */
export const DEFAULT_PRICE_CHANGE_TEXT = 'The price shown is based on what I selected. If my service changes at the appointment (a different size, length or extra add-ons), the price may change, and {business} will tell me before doing the work.'

export const DEFAULT_AGREEMENTS: AgreementSettings = {
    priceChange: { enabled: true, text: '' },
    requireAge: true,
    photoConsent: false,
    waiver: { enabled: false, title: 'Service waiver', text: '' },
}

export function parseAgreementSettings(raw: unknown): AgreementSettings {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
    const text = typeof r.waiver?.text === 'string' ? r.waiver.text.trim().slice(0, 4000) : ''
    const priceText = typeof r.priceChange?.text === 'string' ? r.priceChange.text.trim().slice(0, 600) : ''
    return {
        priceChange: { enabled: r.priceChange?.enabled !== false, text: priceText },
        requireAge: r.requireAge !== false,
        photoConsent: r.photoConsent === true,
        waiver: {
            enabled: r.waiver?.enabled === true && text.length > 0,
            title: (typeof r.waiver?.title === 'string' && r.waiver.title.trim().slice(0, 80)) || 'Service waiver',
            text,
        },
    }
}

export type AgreementKey = 'policy' | 'price' | 'card' | 'terms' | 'age' | 'waiver' | 'photo'

export interface AgreementItem {
    key: AgreementKey
    required: boolean
    /** The checkbox line. */
    label: string
    /** The full wording agreed to (saved and emailed). */
    text: string
    /** Longer text shown under the checkbox (policy lines, the waiver). */
    details?: string[]
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`
const hoursText = (h: number) => (h % 24 === 0 ? `${h / 24} day${h === 24 ? '' : 's'}` : `${h} hour${h === 1 ? '' : 's'}`)

export interface AgreementInput {
    businessName: string
    refundPolicy: RefundPolicy | null
    settings: AgreementSettings
    depositCents: number | null
    /** Agreed no-show fee, when a card is saved. */
    noShowFeeCents: number
    /** The booking total, for the late cancellation fee in dollars. */
    totalCents: number
    /** A card is saved for fees (with the deposit, or on its own). */
    cardSaved: boolean
}

/** Late cancellation fee for a booking, in cents (0 when off or no card). */
export function lateCancelFeeCents(policy: RefundPolicy | null, totalCents: number): number {
    if (!policy?.lateCancelPercent || !policy.tiers.length) return 0
    const cents = Math.round(Math.max(0, totalCents) * policy.lateCancelPercent / 100)
    return cents >= 50 ? cents : 0
}

/** A card has to be saved at booking: there's a fee to charge it for. */
export function cardNeeded(opts: { noShowFeeCents: number; refundPolicy: RefundPolicy | null; totalCents: number }): boolean {
    return opts.noShowFeeCents > 0 || lateCancelFeeCents(opts.refundPolicy, opts.totalCents) > 0
}

export function bookingAgreements(input: AgreementInput): AgreementItem[] {
    const biz = input.businessName.trim() || 'This business'
    const items: AgreementItem[] = []

    if (input.refundPolicy) {
        const lines = policyLines(input.refundPolicy, input.depositCents)
        if (input.refundPolicy.notes.trim()) lines.push(input.refundPolicy.notes.trim())
        items.push({
            key: 'policy', required: true,
            label: `I agree to ${biz}'s cancellation and refund policy.`,
            text: `I agree to ${biz}'s cancellation and refund policy: ${lines.join(' ')}`,
            details: lines,
        })
    } else {
        items.push({
            key: 'policy', required: true,
            label: `I agree to ${biz}'s booking policies, including refunds and cancellations.`,
            text: `I agree to ${biz}'s booking policies as shown before booking, including refunds and cancellations.`,
        })
    }

    if (input.settings.priceChange.enabled) {
        const text = (input.settings.priceChange.text || DEFAULT_PRICE_CHANGE_TEXT).replace(/\{business\}/g, biz)
        items.push({ key: 'price', required: true, label: text, text })
    }

    if (input.cardSaved) {
        const parts: string[] = []
        if (input.noShowFeeCents > 0) parts.push(`a ${usd(input.noShowFeeCents)} no-show fee if I miss my appointment without cancelling`)
        const late = lateCancelFeeCents(input.refundPolicy, input.totalCents)
        if (late > 0) {
            const last = input.refundPolicy!.tiers[input.refundPolicy!.tiers.length - 1]
            parts.push(`a ${usd(late)} late cancellation fee (${input.refundPolicy!.lateCancelPercent}% of the service price) if I cancel less than ${hoursText(last.hours)} before`)
        }
        const what = parts.length ? parts.join(', and ') : 'fees described in the policy above'
        const text = `I authorize ${biz} to save my card securely with Stripe and charge it later, without asking me again, only for ${what}. ` +
            `Nothing else is charged to it.`
        items.push({ key: 'card', required: true, label: text, text })
    }

    items.push({
        key: 'terms', required: true,
        label: `I agree to AfroAllure's Terms & Conditions and Privacy Policy.`,
        text: `I agree to AfroAllure's Terms & Conditions and Privacy Policy, and understand my information is shared with ${biz} to manage my appointment.`,
    })

    if (input.settings.requireAge) {
        const text = `I'm 18 or older, or I'm the parent or guardian booking for someone under 18.`
        items.push({ key: 'age', required: true, label: text, text })
    }

    if (input.settings.waiver.enabled) {
        const w = input.settings.waiver
        items.push({
            key: 'waiver', required: true,
            label: `I've read and agree to ${biz}'s ${w.title}.`,
            text: `${w.title}: ${w.text}`,
            details: w.text.split(/\n+/).map(s => s.trim()).filter(Boolean),
        })
    }

    if (input.settings.photoConsent) {
        const text = `Optional: ${biz} may photograph my finished look and share it on their website and social media.`
        items.push({ key: 'photo', required: false, label: text, text })
    }
    return items
}

/** Every required agreement is accepted. */
export function missingAgreement(items: AgreementItem[], accepted: readonly string[]): AgreementItem | null {
    return items.find(i => i.required && !accepted.includes(i.key)) ?? null
}

export interface ConsentRecord {
    version: 1
    accepted_at: string
    ip: string | null
    user_agent: string | null
    policy_id: string | null
    /** Fees agreed for the saved card (cents); what can be charged later. */
    fees: { no_show_cents: number; late_cancel_cents: number }
    items: { key: AgreementKey; required: boolean; accepted: boolean; text: string }[]
}

export function consentRecord(items: AgreementItem[], accepted: readonly string[], meta: { at: string; ip: string | null; userAgent: string | null; policyId: string | null; fees?: ConsentRecord['fees'] }): ConsentRecord {
    return {
        version: 1,
        accepted_at: meta.at,
        ip: meta.ip,
        user_agent: meta.userAgent ? meta.userAgent.slice(0, 300) : null,
        policy_id: meta.policyId,
        fees: meta.fees ?? { no_show_cents: 0, late_cancel_cents: 0 },
        items: items.map(i => ({ key: i.key, required: i.required, accepted: accepted.includes(i.key), text: i.text })),
    }
}

/** A saved consent record, read back (for emails and the dashboard). */
export function parseConsentRecord(raw: unknown): ConsentRecord | null {
    const r = raw as ConsentRecord | null
    if (!r || typeof r !== 'object' || !Array.isArray(r.items)) return null
    return { ...r, fees: { no_show_cents: Number(r.fees?.no_show_cents ?? 0) || 0, late_cancel_cents: Number(r.fees?.late_cancel_cents ?? 0) || 0 } }
}

/** The late cancellation fee the client agreed to (and authorized the card for), in cents. */
export function agreedLateCancelFee(raw: unknown): number {
    const r = parseConsentRecord(raw)
    if (!r || !r.items.some(i => i.key === 'card' && i.accepted)) return 0
    return r.fees.late_cancel_cents >= 50 ? r.fees.late_cancel_cents : 0
}

/**
 * Everything the booking page and the server need from a business's policy
 * row, in one place so both agree: the agreements, whether a card is saved,
 * and the fees it could be charged.
 */
export function bookingTerms(row: { refund_policy?: unknown; agreements?: unknown; no_show_fee?: unknown } | null | undefined, opts: {
    businessName: string
    totalCents: number
    depositCents: number | null
    /** The business can take card payments (Stripe set up). No card is saved without it. */
    stripeReady?: boolean
}) {
    const refundPolicy = parseRefundPolicy(row?.refund_policy)
    const settings = parseAgreementSettings(row?.agreements)
    const noShowFee = noShowFeeCents(parseNoShowFee(row?.no_show_fee), opts.totalCents)
    const cardSaved = opts.stripeReady !== false && cardNeeded({ noShowFeeCents: noShowFee, refundPolicy, totalCents: opts.totalCents })
    const items = bookingAgreements({
        businessName: opts.businessName,
        refundPolicy,
        settings,
        depositCents: opts.depositCents,
        noShowFeeCents: cardSaved ? noShowFee : 0,
        totalCents: opts.totalCents,
        cardSaved,
    })
    return { items, refundPolicy, settings, cardSaved, noShowFeeCents: noShowFee, lateCancelFeeCents: lateCancelFeeCents(refundPolicy, opts.totalCents) }
}
