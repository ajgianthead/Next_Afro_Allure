import { changeAppointment, paymentQr, refundSummary } from '@/features/mobile/server/appointments'
import { mobileRoute, notFound } from '@/features/mobile/server/route'

type Params = { id: string; action: string }

/** payment-qr and refund (what can be refunded). */
export const GET = mobileRoute<Params>(async (ctx, { id, action }) => {
    if (action === 'payment-qr') return paymentQr(ctx, id)
    if (action === 'refund') return refundSummary(ctx, id)
    throw notFound('Page')
})

/** accept, decline, confirm, reschedule, cancel, complete… (actionsFor lists what's allowed now). */
export const POST = mobileRoute<Params>((ctx, { id, action }) => changeAppointment(ctx, id, action), { onceOnly: true })
