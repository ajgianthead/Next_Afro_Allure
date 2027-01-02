import { blockTime } from '@/features/mobile/server/hours'
import { mobileRoute } from '@/features/mobile/server/route'

/** { date, allDay } or { date, span: [from, to] } in minutes from midnight. */
export const POST = mobileRoute(blockTime, { onceOnly: true })
