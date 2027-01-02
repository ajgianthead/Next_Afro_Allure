import { listServices } from '@/features/mobile/server/people'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute(listServices)
