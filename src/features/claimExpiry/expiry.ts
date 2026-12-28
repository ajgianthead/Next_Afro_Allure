// Expiry for accounts and sites the admin sets up before the owner claims
// them. Pure: shared by the admin pages, the server actions and the daily
// Trigger.dev task.

/** How long the owner has to claim, in days. */
export const EXPIRY_CHOICES = [7, 14, 30] as const
export type ExpiryDays = typeof EXPIRY_CHOICES[number]
export const DEFAULT_EXPIRY_DAYS: ExpiryDays = 14

/** After expiry, how long a hidden account can still be revived before it is deleted. */
export const REVIVE_DAYS = 30

const DAY = 86_400_000

export const isExpiryDays = (n: unknown): n is ExpiryDays => (EXPIRY_CHOICES as readonly unknown[]).includes(n)

/** The expiry date `days` from `now`, at the end of that day's hour. */
export const expiryFrom = (days: ExpiryDays, now = new Date()) => new Date(now.getTime() + days * DAY).toISOString()

/** Whole days left, rounded up (0 once it has passed). */
export function daysLeft(expiresAt: string, now = new Date()): number {
    return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / DAY))
}

/**
 * Which reminder is due: 1 (three days before) or 2 (one day before), or null.
 * `sent` is how many have gone out for this expiry date. A late run sends only
 * the most recent reminder that's due.
 */
export function reminderDue(expiresAt: string, sent: number, now = new Date()): 1 | 2 | null {
    const left = new Date(expiresAt).getTime() - now.getTime()
    if (left <= 0) return null
    if (left <= DAY) return sent < 2 ? 2 : null
    if (left <= 3 * DAY) return sent < 1 ? 1 : null
    return null
}

/** Hidden long enough to delete. */
export const purgeDue = (expiredAt: string, now = new Date()) => now.getTime() - new Date(expiredAt).getTime() >= REVIVE_DAYS * DAY

/** The web address a hidden account holds instead of its own, freeing the real one. */
export const hiddenUrlName = (businessId: string) => `expired-${businessId.replace(/-/g, '').slice(0, 12)}`

/** A short label for the admin: "Expires in 5 days", "Expires today", "Expired". */
export function expiryLabel(expiresAt: string | null, expiredAt: string | null, now = new Date()): string | null {
    if (expiredAt) return 'Expired'
    if (!expiresAt) return null
    const left = daysLeft(expiresAt, now)
    if (left === 0) return 'Expires today'
    return left === 1 ? 'Expires in 1 day' : `Expires in ${left} days`
}
