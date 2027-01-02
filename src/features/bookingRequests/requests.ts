// Booking requests: when a business approves bookings itself, an online
// booking waits (PENDING, holding the time) until the business accepts or
// declines it, or it runs out. Pure module, relative imports only: used by
// the app and inside Trigger.dev.

/** How long a business has to answer (less when the appointment is sooner). */
export const REQUEST_WINDOW_HOURS = 24

export type RequestOutcome = 'accepted' | 'declined' | 'expired' | 'withdrawn'

/** Approving by hand only applies without a deposit: a paid deposit is already a commitment. */
export function needsApproval(policy: { deposit?: unknown; manual_approval?: unknown } | null | undefined): boolean {
    return policy?.manual_approval === true && (policy.deposit as { enabled?: boolean } | null)?.enabled !== true
}

/** 24 hours from now, or the start of the appointment if that comes first. */
export function requestExpiry(nowMs: number, startISO: string): string {
    return new Date(Math.min(nowMs + REQUEST_WINDOW_HOURS * 3_600_000, Date.parse(startISO))).toISOString()
}

interface RequestRow {
    status?: string | null
    approval_expires_at?: string | null
    approval_outcome?: string | null
}

/** A request nobody has answered yet (whatever the status is now). */
export const isUnansweredRequest = (row: RequestRow | null | undefined): boolean =>
    !!row?.approval_expires_at && !row.approval_outcome

/** A request still waiting for the business. */
export const isOpenRequest = (row: RequestRow | null | undefined): boolean =>
    row?.status === 'PENDING' && isUnansweredRequest(row)

/** "Answer within 5 hours", "Answer within 20 minutes". */
export function timeLeftLabel(expiresAtISO: string, nowMs: number): string {
    const minutes = Math.floor((Date.parse(expiresAtISO) - nowMs) / 60_000)
    if (!(minutes > 0)) return 'About to expire'
    if (minutes < 60) return `Answer within ${minutes} minute${minutes === 1 ? '' : 's'}`
    const hours = Math.floor(minutes / 60)
    return `Answer within ${hours} hour${hours === 1 ? '' : 's'}`
}

/** The optional note a business adds when declining. */
export const cleanDeclineMessage = (v: unknown): string => String(v ?? '').trim().slice(0, 500)
