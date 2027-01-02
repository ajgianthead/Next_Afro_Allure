import { setWeekday } from '@/features/mobile/server/hours'
import { mobileRoute } from '@/features/mobile/server/route'

/** One weekday: { day (0 is Monday), working, hours, breaks }. */
export const POST = mobileRoute<{ id: string }>((ctx, { id }) => setWeekday(ctx, id), { onceOnly: true })
