// The policy cards on a website: written from the business's Booking Settings,
// with the wording changes and removals the business made in the builder. Pure.

import type { SiteInfo } from '@/features/siteBuilder/siteData'

export type PolicyIcon = 'deposit' | 'cancel' | 'reschedule' | 'late' | 'noshow' | 'info' | 'extra'

export interface Policy {
    id: string
    title: string
    text: string
    icon: PolicyIcon
    /** A few words, for one-line layouts. */
    short: string
    amount?: string
}

/** What the business changed on a card that comes from Booking Settings. */
export interface PolicyEdit {
    title?: string
    text?: string
    hidden?: boolean
}
export type PolicyEdits = Record<string, PolicyEdit>

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`

/** The cards Booking Settings calls for, in plain words. */
export function settingsPolicies(p: SiteInfo['policies']): Policy[] {
    return [
        ...(p.deposit ? [{ id: 'deposit', title: 'Deposit', text: `A ${p.deposit.replace(/ to book$/, '')} holds your spot and goes toward your total.`, icon: 'deposit' as const, short: 'Deposit to book', amount: p.deposit.split(' ')[0] }] : []),
        {
            id: 'cancel', title: 'Cancellations', icon: 'cancel' as const,
            ...(p.cancellation
                ? { text: p.cancellation.text, short: p.cancellation.short }
                : { text: p.cancelDays > 0 ? `Cancel at least ${days(p.cancelDays)} before your appointment.` : 'Cancel online any time before your appointment.', short: p.cancelDays > 0 ? `Cancel ${days(p.cancelDays)} ahead` : 'Free cancellation' }),
        },
        {
            id: 'reschedule', title: 'Rescheduling', icon: 'reschedule' as const,
            ...(p.reschedule
                ? { text: p.reschedule.text, short: p.reschedule.short }
                : { text: p.rescheduleDays > 0 ? `Reschedule at least ${days(p.rescheduleDays)} before your appointment.` : 'Reschedule online any time before your appointment.', short: p.rescheduleDays > 0 ? `Reschedule ${days(p.rescheduleDays)} ahead` : 'Easy rescheduling' }),
        },
        ...(p.lateFee ? [{ id: 'late', title: 'Running late', text: `There’s a fee of ${p.lateFee}.`, icon: 'late' as const, short: 'Late fee', amount: p.lateFee.split(' ')[0] }] : []),
        ...(p.lateCancel ? [{ id: 'latecancel', title: 'Late cancellations', text: p.lateCancel.text, icon: 'cancel' as const, short: 'Late cancellation fee', amount: p.lateCancel.amount }] : []),
        ...(p.noShowFee ? [{ id: 'noshow', title: 'No-shows', text: `There’s a fee of ${p.noShowFee}.`, icon: 'noshow' as const, short: 'No-show fee', amount: p.noShowFee.split(' ')[0] }] : []),
        ...(p.refundNotes ? [{ id: 'refund-notes', title: 'Good to know', text: p.refundNotes, icon: 'info' as const, short: 'Good to know' }] : []),
    ]
}

/** Settings cards with the business's wording, minus the ones it removed. */
export function applyPolicyEdits(cards: Policy[], edits: PolicyEdits | undefined): Policy[] {
    return cards.flatMap(card => {
        const e = edits?.[card.id]
        if (!e) return [card]
        if (e.hidden) return []
        const title = e.title?.trim()
        const text = e.text?.trim()
        return [{ ...card, ...(title ? { title, short: title } : {}), ...(text ? { text } : {}) }]
    })
}

/** Lines for "Before your appointment": the business's own, else its Read-before-booking note. */
export function prepLines(own: string | undefined, readBeforeBooking: string): string[] {
    const clean = (list: string[]) => list.map(x => x.trim()).filter(Boolean)
    if (own?.trim()) return clean(own.split('\n'))
    // A note written on several lines keeps them; a paragraph becomes one line per sentence.
    if (/\n/.test(readBeforeBooking.trim())) return clean(readBeforeBooking.split('\n'))
    return clean(readBeforeBooking.split(/(?<=[.!?])\s+/))
}
