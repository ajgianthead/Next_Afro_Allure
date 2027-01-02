// Which of the optional payment methods (Booking Settings → Payments) a
// business turned on or off. Pure.

export const OPTIONAL_METHODS = ['google_pay', 'apple_pay', 'amazon_pay', 'cashapp'] as const
export type OptionalMethod = typeof OPTIONAL_METHODS[number]
type Config = Partial<Record<OptionalMethod, { display_preference?: { preference?: string | null } } | null>> | null | undefined
export type MethodChanges = Partial<Record<OptionalMethod, { display_preference: { preference: 'on' | 'off' } }>>

const choice = (config: Config, m: OptionalMethod): 'on' | 'off' => (config?.[m]?.display_preference?.preference === 'on' ? 'on' : 'off')

/** Only what changed, or null. A method Stripe didn't report counts as off. */
export function paymentMethodChanges(wanted: Config, current: Config): MethodChanges | null {
    const changes: MethodChanges = {}
    for (const m of OPTIONAL_METHODS) {
        const preference = choice(wanted, m)
        if (preference !== choice(current, m)) changes[m] = { display_preference: { preference } }
    }
    return Object.keys(changes).length ? changes : null
}

/** The saved configuration id. Businesses without one can have '' or a quoted '""' in the database. */
export const paymentConfigId = (raw: string | null | undefined): string | null => raw?.replace(/"/g, '').trim() || null
