// Plans the admin can put a business on. Pure: shared by the admin forms and
// the server actions that apply them.

export type AdminPlanChoice =
    | { kind: 'starter' }
    /** Growth free until a date (subscription_status 'complimentary'); the daily job moves them to Starter after. */
    | { kind: 'growth_free'; until: string }
    /** Invite-only creator access: Growth for good. */
    | { kind: 'lifetime'; reason: string }

export const DEFAULT_FREE_DAYS = 30

/** The date `days` from `from`, as YYYY-MM-DD. */
export function daysFromNow(days: number, from: Date = new Date()): string {
    const d = new Date(from)
    d.setDate(d.getDate() + days)
    return d.toISOString().slice(0, 10)
}

/** A problem with the choice, or null when it can be applied. */
export function planChoiceProblem(choice: AdminPlanChoice, now: Date = new Date()): string | null {
    if (choice.kind === 'growth_free') {
        const until = new Date(`${choice.until}T23:59:59Z`)
        if (Number.isNaN(until.getTime())) return 'Pick the date free Growth ends.'
        if (until.getTime() <= now.getTime()) return 'The end date has to be in the future.'
    }
    if (choice.kind === 'lifetime' && !choice.reason.trim()) return 'Add a reason, for example "Content partner, 4 reels".'
    return null
}

/** The business_users fields a plan choice sets. */
export function planFields(choice: AdminPlanChoice, now: Date = new Date()): Record<string, unknown> {
    switch (choice.kind) {
        case 'starter':
            return {
                plan_type: 'STARTER', subscription_plan: null, subscription_status: null,
                complimentary_until: null, lifetime_granted_at: null, lifetime_reason: null, sms_enabled: false,
            }
        case 'growth_free':
            return {
                plan_type: 'GROWTH', subscription_plan: 'GROWTH', subscription_status: 'complimentary',
                complimentary_until: new Date(`${choice.until}T23:59:59Z`).toISOString(),
                lifetime_granted_at: null, lifetime_reason: null,
            }
        case 'lifetime':
            return {
                plan_type: 'GROWTH', subscription_plan: 'GROWTH', subscription_status: 'lifetime',
                complimentary_until: null, lifetime_granted_at: now.toISOString(), lifetime_reason: choice.reason.trim(),
                // SMS Reminders come with lifetime access, with the normal monthly text allowance.
                sms_enabled: true,
            }
    }
}

export function describePlan(row: { plan_type?: string | null; subscription_status?: string | null; complimentary_until?: string | null }): string {
    const s = row.subscription_status
    if (s === 'lifetime') return 'Creator · lifetime'
    if (s === 'active') return 'Growth · paying'
    if (s === 'trialing') return 'Growth · trial'
    if (s === 'complimentary') {
        return row.complimentary_until
            ? `Growth free until ${new Date(row.complimentary_until).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
            : 'Growth · free'
    }
    if (s === 'past_due') return 'Growth · payment failed'
    if (s === 'canceled') return 'Starter · cancelled Growth'
    return 'Starter'
}
