import { getClient } from '@/features/mobile/server/people'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute<{ id: string }>((ctx, { id }) => getClient(ctx, id))
