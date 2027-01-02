// The version of the Terms and Privacy Policy owners must have agreed to.
//
// When you change the Terms or the Privacy Policy in a way owners need to
// agree to: update src/app/terms and src/app/privacy (and their "Effective"
// date), then set a new TERMS_VERSION here with what changed in plain words.
// Everyone is asked to agree the next time they open their dashboard.

export const TERMS_VERSION = '2027-01-01'
export const TERMS_EFFECTIVE = 'January 1, 2027'

/** What changed, in plain words. The documents themselves are what's agreed to. */
export const TERMS_CHANGES: { title: string; body: string }[] = [
    { title: 'Your booking policies', body: 'AfroAllure shows clients your deposit, refund and cancellation rules, keeps a record of what they agreed to, and refunds them by your policy. You’re responsible for your rules being lawful and honored.' },
    { title: 'Saved cards and fees', body: 'You may charge a client’s saved card only as your policy described when they booked. If you add a processing fee, it’s shown before they book and can’t be more than the card processing cost.' },
    { title: 'Deals, rewards and referrals', body: 'The discounts you offer come out of your price, and you agree to honor them while they’re active.' },
    { title: 'Messages and calendars', body: 'We send appointment emails and texts to your clients for you. If you connect a personal calendar, we read only when you’re busy, never event details.' },
    { title: 'Client information', body: 'You may use your clients’ information only to serve them and run your business. The Privacy Policy now lists what we keep about clients and the companies that help us run AfroAllure.' },
]

/**
 * Whether the owner still has to agree. False until the database has the
 * column (20270107000000_terms_and_updates.sql), so nobody is stuck on a
 * question that can't be saved.
 */
export function needsTerms(row: Record<string, unknown> | null | undefined): boolean {
    return !!row && 'terms_version' in row && row.terms_version !== TERMS_VERSION
}
