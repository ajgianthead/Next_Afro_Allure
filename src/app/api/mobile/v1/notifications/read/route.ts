import { markRead } from '@/features/mobile/server/notifications'
import { mobileRoute } from '@/features/mobile/server/route'

/** { id } for one, or {} for all. */
export const POST = mobileRoute(markRead)
