// "What's new": shown once to each business in the dashboard, and again any
// time from Help & Tours.
//
// To announce an update, add it at the top of RELEASES with a new id. Each
// business sees only the newest one, once. New accounts start with the newest
// marked as seen.

export type ReleaseIcon = 'requests' | 'website' | 'scheduling' | 'refunds' | 'deals' | 'share' | 'calendar' | 'messages'

export interface ReleaseItem {
    icon: ReleaseIcon
    title: string
    body: string
    /** Where to try it. */
    href?: string
    /** Part of the Growth plan. */
    growth?: boolean
}

export interface Release {
    id: string
    date: string
    title: string
    intro: string
    items: ReleaseItem[]
}

export const RELEASES: Release[] = [
    {
        id: '2027-01',
        date: 'January 2027',
        title: 'More control over your bookings',
        intro: 'Here’s what we built for you. Everything is ready to use now.',
        items: [
            { icon: 'requests', title: 'Approve bookings yourself', body: 'Don’t take deposits? Have clients send a request, then accept or decline it.', href: '/dashboard/booking-settings/payments' },
            { icon: 'website', title: 'A new website builder', body: 'Pick a look, then change any section: layouts, fonts, photos, and now every policy card.', href: '/dashboard/booking-site' },
            { icon: 'scheduling', title: 'Smarter scheduling', body: 'Breaks, rest between clients, booking limits, and start times that don’t leave gaps you can’t fill.', href: '/dashboard/booking-settings/scheduling' },
            { icon: 'refunds', title: 'Refunds that follow your policy', body: 'Choose a cancellation policy and clients are refunded by it automatically.', href: '/dashboard/booking-settings/policies' },
            { icon: 'deals', title: 'Deals', body: 'Put a service, an option or a whole category on sale.', href: '/dashboard/deals' },
            { icon: 'share', title: 'Share all your openings', body: 'Post every service at once, as open windows or every single start time.', href: '/dashboard/openings' },
            { icon: 'calendar', title: 'Your bookings in your calendar', body: 'See them in Google, Apple or Outlook Calendar.', href: '/dashboard/booking-settings/calendar' },
            { icon: 'messages', title: 'Texts and your own wording', body: 'Text clients their confirmations and reminders, in your words.', href: '/dashboard/booking-settings/messages', growth: true },
        ],
    },
]

export const LATEST_RELEASE: Release = RELEASES[0]

/** Whether to show the newest update. False until the database can remember it was seen. */
export function hasUnseenRelease(row: Record<string, unknown> | null | undefined): boolean {
    return !!row && 'last_update_seen' in row && row.last_update_seen !== LATEST_RELEASE.id
}
