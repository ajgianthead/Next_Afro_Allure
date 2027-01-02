import { savePhone } from '@/features/mobile/server/notifications'
import { mobileRoute } from '@/features/mobile/server/route'

/** { token, platform, alerts? }: this phone gets alerts. */
export const POST = mobileRoute(savePhone)
