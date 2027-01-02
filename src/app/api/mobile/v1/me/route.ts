import { accountFor } from '@/features/mobile/account'
import { mobileRoute } from '@/features/mobile/server/route'
import { BusinessPolicy } from '@/lib/businessPolicy/BusinessPolicy'

/** Who's signed in and what their app shows. Asked for each time the app opens. */
export const GET = mobileRoute(async ({ supabase, business, user }) => {
    // No policy saved yet shouldn't keep anyone out of the app.
    const policy = await BusinessPolicy.fetch(supabase, business.business_id).catch(() => null)
    return accountFor(business, user.email, !!policy?.deposit?.enabled)
})
