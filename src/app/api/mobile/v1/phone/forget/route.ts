import { forgetPhone } from '@/features/mobile/server/notifications'
import { mobileRoute } from '@/features/mobile/server/route'

/** { token }: this phone stops getting alerts. */
export const POST = mobileRoute(forgetPhone)
