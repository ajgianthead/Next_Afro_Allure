// The account the companion app is signed in to, and the features it shows.
// The app hides anything that's off; the server still checks every request.

import { bookingUrl } from '@/lib/bookingUrl'
import { effectivePlanType } from '@/lib/beta'
import { getBusinessPermissions } from '@/lib/permissions'
import { resolveTimezone } from '@/lib/timezone'
import { needsTerms } from '@/features/updates/terms'
import type { Database } from '../../../lib/database.types'

/** Older app versions are asked to update. Raise it only when one would break. */
export const MIN_APP_VERSION = '1.0.0'

export function accountFor(b: Database['public']['Tables']['business_users']['Row'], userEmail: string | null, takesDeposits: boolean) {
    const allowed = getBusinessPermissions(effectivePlanType(b.plan_type))
    return {
        email: userEmail,
        business: {
            id: b.business_id,
            name: b.business_name,
            bookingUrl: bookingUrl(b.url_name, '/book'),
            timezone: resolveTimezone((b.account_settings as any)?.timezone),
        },
        features: {
            /** Payment links, QR codes, refunds and earnings. */
            payments: b.completed_stripe_onboarding,
            /** They take deposits, so a booking they add can ask for one. */
            deposits: b.completed_stripe_onboarding && takesDeposits,
            analytics: allowed.canViewDetailedAnalytics,
            loyalty: allowed.canUseLoyalty,
        },
        /** They have to agree to new terms on the website first. */
        needsTerms: needsTerms(b as any),
        minAppVersion: MIN_APP_VERSION,
    }
}

export type MobileAccount = ReturnType<typeof accountFor>
