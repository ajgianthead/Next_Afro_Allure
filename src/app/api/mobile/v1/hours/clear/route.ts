import { clearDate } from '@/features/mobile/server/hours'
import { mobileRoute } from '@/features/mobile/server/route'

/** { date }: back to the usual hours. */
export const POST = mobileRoute(clearDate, { onceOnly: true })
