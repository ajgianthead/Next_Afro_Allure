// Appointment reads and changes for the companion app. The changes are the
// dashboard's own functions, so booking, payment and refund rules live once.

import { markAppointmentAs } from '@/app/dashboard/(other)/appointments/actions'
import { acceptBookingRequestAction, declineBookingRequestAction } from '@/features/bookingRequests/server/actions'
import { cancelAppointmentAction, confirmAppointmentAction, createManualAppointmentAction, getPaymentQrAction, markDepositPaidAction, rescheduleAppointmentAction, sendConfirmationLinkAction, sendPaymentLinkAction } from '@/features/manualBooking/server/actions'
import { getRefundSummaryAction, issueRefundAction } from '@/features/refunds/server/actions'
import { collectsBalancesOnline } from '@/features/stripe/balance'
import { actionsFor, appointmentDetail, appointmentSummary, readRange, type MobileAction } from '../appointments'
import { MobileError, notFound, unwrap, type MobileContext } from './route'

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export const isUuid = (v: string) => UUID.test(v)

async function ownAppointment({ supabase, business }: MobileContext, id: string) {
    if (!isUuid(id)) throw notFound('Appointment')
    const { data, error } = await supabase.from('appointments').select('*').eq('id', id).eq('business', business.business_id).maybeSingle()
    if (error) throw new Error(error.message)
    if (!data) throw notFound('Appointment')
    return data
}

export async function listAppointments({ req, supabase, business }: MobileContext) {
    const q = new URL(req.url).searchParams
    const range = readRange(q.get('from'), q.get('to'))
    if ('problem' in range) throw new MobileError(range.problem, 400)
    const { data, error } = await supabase.from('appointments').select('*')
        .eq('business', business.business_id).lt('start', range.to).gt('end', range.from)
        .order('start', { ascending: true }).limit(1000)
    if (error) throw new Error(error.message)
    return data.map(appointmentSummary)
}

/** Booking requests waiting for an answer, whatever their date. */
export async function openRequests({ supabase, business }: MobileContext) {
    const { data, error } = await supabase.from('appointments').select('*')
        .eq('business', business.business_id).eq('status', 'PENDING').not('approval_expires_at', 'is', null).is('approval_outcome', null)
        .order('approval_expires_at', { ascending: true }).limit(100)
    if (error) throw new Error(error.message)
    return data.map(appointmentSummary)
}

export async function getAppointment(ctx: MobileContext, id: string) {
    return appointmentDetail(await ownAppointment(ctx, id), ctx.business.completed_stripe_onboarding, collectsBalancesOnline(ctx.business))
}

export async function createAppointment(ctx: MobileContext) {
    const b = ctx.body
    const c = b.client ?? {}
    const text = (v: unknown) => (typeof v === 'string' ? v : '')
    if (!isUuid(text(b.serviceId))) throw new MobileError('Choose a service.')
    const made = unwrap(await createManualAppointmentAction({
        startISO: text(b.start),
        endISO: text(b.end),
        serviceId: b.serviceId,
        clientData: { firstName: text(c.firstName), lastName: text(c.lastName), email: text(c.email), phoneNumber: text(c.phone) },
        deposit: b.deposit === true,
        selectedAddons: Array.isArray(b.addonIds) ? b.addonIds.filter((x: unknown) => typeof x === 'string') : [],
        styleSelection: b.styleSelection ?? null,
    }))
    return getAppointment(ctx, made.id)
}

const changes: Partial<Record<MobileAction, (ctx: MobileContext, id: string) => Promise<unknown>>> = {
    accept: async (_, id) => unwrap(withData(await acceptBookingRequestAction(id))),
    decline: async ({ body }, id) => unwrap(withData(await declineBookingRequestAction(id, typeof body.message === 'string' ? body.message : undefined))),
    confirm: async (_, id) => unwrap(await confirmAppointmentAction(id, '')),
    'send-confirmation': async (_, id) => unwrap(await sendConfirmationLinkAction(id)),
    'deposit-paid': async ({ body }, id) => unwrap(await markDepositPaidAction(id, body.amountCents)),
    'payment-link': async (_, id) => unwrap(await sendPaymentLinkAction(id)),
    complete: ({ business }, id) => markAppointmentAs(business.business_id, 'COMPLETED', 0, id),
    'no-show': ({ business }, id) => markAppointmentAs(business.business_id, 'NO_SHOW', 0, id),
    reschedule: async ({ body }, id) => unwrap(await rescheduleAppointmentAction({ appointmentId: id, startISO: String(body.start ?? ''), endISO: String(body.end ?? '') })),
    cancel: async ({ body }, id) => unwrap(await cancelAppointmentAction(id, body.keepPayment === true ? { refund: 'keep', keepReason: String(body.reason ?? '') } : {})),
    refund: async ({ body, req }, id) => {
        const res = await issueRefundAction({
            appointmentId: id, scope: body.scope, amount: body.amountCents, reason: body.reason, note: body.note,
            cancelAppointment: body.cancelAppointment === true,
            // Also Stripe's own guard against refunding twice.
            requestId: req.headers.get('idempotency-key') ?? '',
        })
        if (!res.ok) throw new MobileError(res.error)
    },
}

const withData = (r: { ok: true } | { ok: false; error: string }) => (r.ok ? { ok: true as const, data: null } : r)

export const isChange = (action: string): action is MobileAction => Object.hasOwn(changes, action)

/** Does one thing to an appointment, if it's allowed right now, and returns how it looks after. */
export async function changeAppointment(ctx: MobileContext, id: string, action: string) {
    if (!isChange(action)) throw notFound('Page')
    const appt = await ownAppointment(ctx, id)
    if (!actionsFor(appt, ctx.business.completed_stripe_onboarding, collectsBalancesOnline(ctx.business)).includes(action)) {
        throw new MobileError('This appointment has changed, so that can’t be done now. Refresh to see the latest.', 409, 'changed')
    }
    await changes[action]!(ctx, id)
    return getAppointment(ctx, id)
}

export async function paymentQr(ctx: MobileContext, id: string) {
    await ownAppointment(ctx, id)
    return unwrap(await getPaymentQrAction(id))
}

export async function refundSummary(ctx: MobileContext, id: string) {
    await ownAppointment(ctx, id)
    return getRefundSummaryAction(id)
}
