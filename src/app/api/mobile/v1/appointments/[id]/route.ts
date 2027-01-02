import { getAppointment } from '@/features/mobile/server/appointments'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute<{ id: string }>((ctx, { id }) => getAppointment(ctx, id))
