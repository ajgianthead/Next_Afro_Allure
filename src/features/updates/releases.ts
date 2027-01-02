// "What's new": product updates the admin writes at /admin/updates. Each
// business is shown the newest published one once, and can open it again from
// Help & Tours. New accounts start with the newest marked as seen.

export interface Release {
    id: string
    title: string
    /** One or two sentences under the title. */
    intro: string
    /** The update itself, in the markup described in markup.ts. */
    body: string
    /** Null while it's a draft. */
    publishedAt: string | null
}

/**
 * The first update. Shown from here until the product_updates table exists
 * (20270108000000_product_updates.sql, which starts with this same update).
 */
export const BUILT_IN_RELEASE: Release = {
    id: '2027-01',
    title: 'More control over your bookings',
    intro: 'Here’s what we built for you. Everything is ready to use now.',
    publishedAt: '2027-01-01T17:00:00.000Z',
    body: `## :requests: [Approve bookings yourself](/dashboard/booking-settings/payments)
Don’t take deposits? Have clients send a request, then accept or decline it.

## :website: [A new website builder](/dashboard/booking-site)
Pick a look, then change any section: layouts, fonts, photos, and now every policy card.

## :scheduling: [Smarter scheduling](/dashboard/booking-settings/scheduling)
Breaks, rest between clients, booking limits, and start times that don’t leave gaps you can’t fill.

## :refunds: [Refunds that follow your policy](/dashboard/booking-settings/policies)
Choose a cancellation policy and clients are refunded by it automatically.

## :deals: [Deals](/dashboard/deals)
Put a service, an option or a whole category on sale.

## :share: [Share all your openings](/dashboard/openings)
Post every service at once, as open windows or every single start time.

## :calendar: [Your bookings in your calendar](/dashboard/booking-settings/calendar)
See them in Google, Apple or Outlook Calendar.

## :messages: [Texts and your own wording](/dashboard/booking-settings/messages) {Growth}
Text clients their confirmations and reminders, in your words.`,
}

/** Whether to show `latest`. False until the database can remember it was seen. */
export function hasUnseenRelease(row: Record<string, unknown> | null | undefined, latest: Release | null): boolean {
    return !!latest && !!row && 'last_update_seen' in row && row.last_update_seen !== latest.id
}

/** "January 2027" */
export function releaseMonth(publishedAt: string | null): string {
    return new Date(publishedAt ?? Date.now()).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'America/New_York' })
}

export const UPDATE_LIMITS = { title: 80, intro: 240, body: 10_000 } as const

export interface UpdateInput { title: string; intro: string; body: string }

/** Why this can't be published, or null when it can. Drafts only need a title. */
export function updateProblem(input: UpdateInput, publishing: boolean): string | null {
    if (!input.title.trim()) return 'Add a title.'
    for (const key of ['title', 'intro', 'body'] as const) {
        if (input[key].length > UPDATE_LIMITS[key]) return `The ${key} can be up to ${UPDATE_LIMITS[key].toLocaleString('en-US')} characters.`
    }
    if (publishing && !input.intro.trim()) return 'Add a short intro before publishing.'
    if (publishing && !input.body.trim()) return 'Write the update before publishing.'
    return null
}
