import { getEarnings } from '@/features/mobile/server/earnings'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute(getEarnings)
