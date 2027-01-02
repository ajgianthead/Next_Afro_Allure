import { getOpeningsFor } from '@/features/mobile/server/openings'
import { mobileRoute } from '@/features/mobile/server/route'

/** ?range=week|7days|month &times=windows|every|few &services=id,id (none: all) */
export const GET = mobileRoute(getOpeningsFor)
