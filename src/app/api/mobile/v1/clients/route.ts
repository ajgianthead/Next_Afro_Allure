import { addClient, listClients } from '@/features/mobile/server/people'
import { mobileRoute } from '@/features/mobile/server/route'

export const GET = mobileRoute(listClients)
export const POST = mobileRoute(addClient, { onceOnly: true })
