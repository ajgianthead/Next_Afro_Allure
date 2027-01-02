import { accountFor } from '@/features/mobile/account'
import { mobileRoute } from '@/features/mobile/server/route'

/** Who's signed in and what their app shows. Asked for each time the app opens. */
export const GET = mobileRoute(async ({ business, user }) => accountFor(business, user.email))
