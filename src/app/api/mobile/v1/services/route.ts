import { listServices } from '@/features/mobile/server/services'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute(listServices)
