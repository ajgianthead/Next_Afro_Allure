import { createAppointment, listAppointments, openRequests } from '@/features/mobile/server/appointments'
import { mobileRoute } from '@/features/mobile/server/route'

/** ?from=&to= for a span of time, or ?requests=open for booking requests to answer. */
export const GET = mobileRoute(ctx => (new URL(ctx.req.url).searchParams.get('requests') === 'open' ? openRequests(ctx) : listAppointments(ctx)))
export const POST = mobileRoute(createAppointment, { onceOnly: true })
