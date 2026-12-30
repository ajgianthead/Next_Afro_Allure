import { headers } from 'next/headers'
import { clientIp } from '@/lib/abuse/guard'
import { bookingTerms, consentRecord, missingAgreement, type ConsentRecord } from '../agreements'

/**
 * Checks the client accepted every required agreement for this booking (rebuilt
 * from the business's policy row, not the browser's wording) and returns the
 * consent record to save on the appointment. Throws with the missing item.
 */
export async function consentForBooking(policyRow: { id?: string | null; refund_policy?: unknown; agreements?: unknown; no_show_fee?: unknown } | null | undefined, opts: {
    businessName: string
    totalCents: number
    depositCents: number | null
    stripeReady?: boolean
    accepted: unknown
}): Promise<{ record: ConsentRecord; terms: ReturnType<typeof bookingTerms> }> {
    const accepted = Array.isArray(opts.accepted) ? opts.accepted.filter((k): k is string => typeof k === 'string').slice(0, 10) : []
    const terms = bookingTerms(policyRow, opts)
    const missing = missingAgreement(terms.items, accepted)
    if (missing) throw new Error(`Please agree to: ${missing.label}`)
    let ip: string | null = null
    let userAgent: string | null = null
    try {
        ip = await clientIp()
        userAgent = (await headers()).get('user-agent')
    } catch { /* outside a request (tests) */ }
    return {
        terms,
        record: consentRecord(terms.items, accepted, { at: new Date().toISOString(), ip: ip === 'unknown' ? null : ip, userAgent, policyId: policyRow?.id ?? null,
            fees: terms.cardSaved ? { no_show_cents: terms.noShowFeeCents, late_cancel_cents: terms.lateCancelFeeCents } : { no_show_cents: 0, late_cancel_cents: 0 },
        }),
    }
}
