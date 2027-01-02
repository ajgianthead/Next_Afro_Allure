// Which phone alert each notification belongs to. Pure, and shared by the
// sender, the companion app's API and Trigger.dev (relative imports only).

export const ALERTS = ['bookings', 'changes', 'payments', 'waitlist'] as const
export type Alert = (typeof ALERTS)[number]
export type AlertChoices = Record<Alert, boolean>

/** Waitlist messages are only news, so they start off. */
const DEFAULTS: AlertChoices = { bookings: true, changes: true, payments: true, waitlist: false }

export function readChoices(raw: unknown): AlertChoices {
    const r = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
    return Object.fromEntries(ALERTS.map(a => [a, typeof r[a] === 'boolean' ? r[a] : DEFAULTS[a]])) as AlertChoices
}

export function alertFor(type: string): Alert {
    if (type === 'waitlist') return 'waitlist'
    if (type === 'cancelled-booking' || type === 'rescheduled-booking') return 'changes'
    if (type.startsWith('payment') || type.startsWith('refund')) return 'payments'
    return 'bookings'
}

/** "‼️Cancelled Appointment Alert‼️" reads as "Cancelled Appointment Alert". */
export const plainTitle = (title: string) => title.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim()
