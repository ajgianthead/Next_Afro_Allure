import { listNotifications } from '@/features/mobile/server/notifications'
import { mobileRoute } from '@/features/mobile/server/route'

/** The newest notifications, and how many are unread. */
export const GET = mobileRoute(listNotifications)
