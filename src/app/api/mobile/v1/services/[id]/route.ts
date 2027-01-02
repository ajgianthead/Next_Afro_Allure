import { mobileRoute } from '@/features/mobile/server/route'
import { updateService } from '@/features/mobile/server/services'

/** { name, description, priceCents, minutes } */
export const POST = mobileRoute<{ id: string }>((ctx, { id }) => updateService(ctx, id), { onceOnly: true })
