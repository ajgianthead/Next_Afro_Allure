import { getHours } from '@/features/mobile/server/hours'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute(getHours)
