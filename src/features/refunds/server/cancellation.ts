// What happens to the money when an appointment is cancelled, following the
// refund policy the client agreed to (the appointment's policy_id row):
//
//   - The client cancels from their link: refund (or credit) per the policy's
//     notice windows, minus any processing fee kept; inside the last window,
//     the late cancellation fee they agreed to is charged to their saved card.
//   - The business cancels: everything paid online is refunded, unless the
//     business chooses to keep it and gives a reason (recorded).
//   - No policy chosen (older bookings, or businesses that refund by hand):
//     nothing moves automatically.
//
// Each appointment is settled once: the `cancellation` column is claimed
// first, and Stripe refunds use a fixed idempotency key per appointment.

import { createAdminClient } from '@/app/utils/supabase/admin'
import { getFeeTier } from '@/lib/businessPlan'
import { AppointmentEmails, formatBusinessAddress } from '@/lib/appointmentEmails/AppointmentEmails'
import { agreedLateCancelFee } from '@/features/agreements/agreements'
import { chargeSavedCard, savedCardFor } from '@/features/noShowFees/server/savedCard'
import { cancellationOutcome, parseRefundPolicy, type CancellationOutcome, type RefundPolicy } from '../policy'
import { refundCore } from './domain'
import { depositInPerson } from '@/features/manualBooking/deposit'
import { isOpenRequest, isUnansweredRequest } from '@/features/bookingRequests/requests'
import { releaseDiscount } from '@/features/bookingRequests/server/notify'
import { upsertBusinessClientAsAdmin } from '@/features/shared/clients/upsertBusinessClient'
import type { Database } from '../../../../lib/database.types'
import { notifyBusiness } from '@/lib/notifications/notify'

type AppointmentRow = Database['public']['Tables']['appointments']['Row']
type Admin = ReturnType<typeof createAdminClient>

const fmt = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)

export interface CancellationRecord {
    by: 'client' | 'business'
    at: string
    notice_hours: number
    policy_id: string | null
    /** No policy: nothing moved automatically. */
    manual: boolean
    percent: number
    paid_cents: number
    refund_cents: number
    payout: 'cash' | 'credit'
    fee_kept_cents: number
    refunded_cents: number
    refund_pending: boolean
    refund_error: string | null
    credit_code: string | null
    credit_expires_at: string | null
    late_fee_cents: number
    late_fee_status: 'succeeded' | 'failed' | null
    late_fee_error: string | null
    /** The business kept what the policy would refund. */
    override_reason: string | null
    explanation: string
}

/** The refund policy the client agreed to when booking (null: refunds stay manual). */
export async function policyForAppointment(admin: Admin, appt: Pick<AppointmentRow, 'policy_id'>): Promise<{ refundPolicy: RefundPolicy | null; cancelDayLimit: number }> {
    if (!appt.policy_id) return { refundPolicy: null, cancelDayLimit: 0 }
    const { data } = await admin.from('business_policies').select('refund_policy, cancel_day_limit').eq('id', appt.policy_id).maybeSingle()
    return { refundPolicy: parseRefundPolicy(data?.refund_policy), cancelDayLimit: Number(data?.cancel_day_limit ?? 0) }
}

/** What the client paid online and hasn't had back (cents). Cash, and a deposit paid in person, are never refunded through Stripe. */
export function paidOnlineCents(appt: Pick<AppointmentRow, 'paid_deposit' | 'deposit_price' | 'deposit_charge_id' | 'service_paid' | 'service_paid_type' | 'paid_amount' | 'refunded_amount' | 'no_show_fee_cents' | 'late_cancel_fee_cents'>): number {
    const deposit = appt.paid_deposit ? Number(appt.deposit_price ?? 0) : 0
    const fees = Number(appt.no_show_fee_cents ?? 0) + Number(appt.late_cancel_fee_cents ?? 0)
    const service = appt.service_paid && appt.service_paid_type === 'PLATFORM'
        ? Math.max(0, Number(appt.paid_amount ?? 0) - deposit - fees)
        : 0
    return Math.max(0, (depositInPerson(appt) ? 0 : deposit) + service - Number(appt.refunded_amount ?? 0))
}

/** The outcome if the client cancelled now (the cancel page shows it before they confirm). */
export async function previewClientCancellation(appointmentId: string): Promise<{
    outcome: CancellationOutcome | null
    /** Cancelling isn't allowed (older bookings with a cancel-by limit). */
    blocked: string | null
    /** No policy: the deposit note from the old cancel-by limit. */
    legacyNote: string | null
}> {
    const admin = createAdminClient()
    const { data: appt } = await admin.from('appointments').select('*').eq('id', appointmentId).maybeSingle()
    if (!appt) throw new Error('Appointment not found.')
    // Not accepted yet: nothing was agreed, so cancelling is always free.
    if (isOpenRequest(appt)) return { outcome: null, blocked: null, legacyNote: null }
    const { refundPolicy, cancelDayLimit } = await policyForAppointment(admin, appt)
    const paid = paidOnlineCents(appt)
    if (!refundPolicy) {
        const daysUntil = (Date.parse(appt.start) - Date.now()) / 86_400_000
        const deposit = appt.paid_deposit ? Number(appt.deposit_price ?? 0) : 0
        if (cancelDayLimit > 0 && daysUntil < cancelDayLimit) {
            return { outcome: null, blocked: `Cancellations are not allowed within ${cancelDayLimit} day${cancelDayLimit !== 1 ? 's' : ''} of your appointment.${deposit ? ` Your deposit of ${fmt(deposit)} cannot be refunded.` : ''}`, legacyNote: null }
        }
        return {
            outcome: null,
            blocked: null,
            legacyNote: deposit
                ? cancelDayLimit > 0
                    ? `Note: Cancelling within ${cancelDayLimit} day${cancelDayLimit !== 1 ? 's' : ''} of your appointment will forfeit your deposit of ${fmt(deposit)}.`
                    : `Note: Your deposit of ${fmt(deposit)} is non-refundable.`
                : null,
        }
    }
    const outcome = cancellationOutcome(refundPolicy, {
        startISO: appt.start,
        cancelledAtISO: new Date().toISOString(),
        paidCents: paid,
        servicePriceCents: 0,
        by: 'client',
        // Only the fee the client agreed to (and authorized their card for) at booking.
        agreedLateFeeCents: agreedLateCancelFee(appt.agreements),
    })
    return { outcome, blocked: null, legacyNote: null }
}

/**
 * Settles the money for an appointment that was just cancelled (status is
 * already CANCELLED). Never throws: problems are recorded on the cancellation
 * and the business is notified so they can finish it by hand.
 */
export async function settleCancellation(appointmentId: string, opts: {
    by: 'client' | 'business'
    /** Business cancels only: keep what was paid (needs a reason). */
    keepReason?: string | null
    /** Business cancels only: money was already handled (refund panel). */
    handled?: boolean
}): Promise<CancellationRecord | null> {
    const admin = createAdminClient()
    const at = new Date().toISOString()

    // Claim: one settlement per appointment.
    const { data: claimed } = await admin.from('appointments')
        .update({ cancellation: { by: opts.by, at, settling: true } as any })
        .eq('id', appointmentId)
        .eq('status', 'CANCELLED')
        .is('cancellation', null)
        .select('*')
    const appt = claimed?.[0] as AppointmentRow | undefined
    if (!appt) return null

    const { data: biz } = await admin.from('business_users')
        .select('business_id, business_name, email, account_settings, stripe_acc_id')
        .eq('business_id', appt.business).single()
    const { refundPolicy } = await policyForAppointment(admin, appt)
    const paid = paidOnlineCents(appt)
    // A request the business hadn't accepted: no fee, and any discount goes back.
    const withdrawn = isUnansweredRequest(appt)
    if (withdrawn) {
        await admin.from('appointments').update({ approval_outcome: opts.by === 'client' ? 'withdrawn' : 'declined' }).eq('id', appt.id)
        await releaseDiscount(admin, appt)
    }

    let outcome: CancellationOutcome | null = null
    if (opts.by === 'business' && !opts.handled) {
        outcome = cancellationOutcome(refundPolicy ?? { preset: 'custom', tiers: [], payout: 'cash', creditDays: 60, keepFee: { kind: 'none', value: 0 }, lateCancelPercent: 0, reschedules: { max: 0, minHours: 0 }, notes: '' },
            { startISO: appt.start, cancelledAtISO: at, paidCents: paid, servicePriceCents: 0, by: 'business' })
        if (opts.keepReason) outcome = { ...outcome, refundCents: 0, keptCents: paid, explanation: `${biz?.business_name ?? 'The business'} kept the ${fmt(paid)} paid. Reason: ${opts.keepReason.trim()}` }
    } else if (opts.by === 'client' && refundPolicy && !withdrawn) {
        outcome = cancellationOutcome(refundPolicy, { startISO: appt.start, cancelledAtISO: at, paidCents: paid, servicePriceCents: 0, by: 'client', agreedLateFeeCents: agreedLateCancelFee(appt.agreements) })
    }

    const record: CancellationRecord = {
        by: opts.by,
        at,
        notice_hours: Math.round(Math.max(0, (Date.parse(appt.start) - Date.parse(at)) / 3_600_000) * 10) / 10,
        policy_id: appt.policy_id,
        manual: !outcome,
        percent: outcome?.percent ?? 0,
        paid_cents: paid,
        refund_cents: outcome?.refundCents ?? 0,
        payout: outcome?.payout ?? 'cash',
        fee_kept_cents: outcome?.feeKeptCents ?? 0,
        refunded_cents: 0,
        refund_pending: false,
        refund_error: null,
        credit_code: null,
        credit_expires_at: null,
        late_fee_cents: outcome?.lateFeeCents ?? 0,
        late_fee_status: null,
        late_fee_error: null,
        override_reason: opts.keepReason?.trim() || null,
        explanation: outcome?.explanation ?? (withdrawn ? 'Cancelled before the booking was accepted.' : opts.handled ? 'Refunded from the appointment.' : 'No refund policy: refunds are handled by the business.'),
    }

    const client = (appt.client_metadata ?? {}) as { firstName?: string; lastName?: string; email?: string }
    const serviceName = (appt.service_data as { name?: string } | null)?.name ?? 'appointment'
    const settings = (biz?.account_settings ?? {}) as any
    const emailBase = {
        clientMetadata: { firstName: client.firstName ?? '', lastName: client.lastName ?? '', email: client.email ?? '' },
        businessData: { id: appt.business, name: biz?.business_name ?? '', email: biz?.email ?? '', address: formatBusinessAddress(settings?.business_address) },
        appointmentData: { id: appt.id, start: appt.start, end: appt.end },
        serviceName,
        notifyBusiness: false,
    }

    // 1. Money back: cash to the card, or credit toward a new booking.
    if (outcome && outcome.refundCents > 0) {
        if (outcome.payout === 'credit' && refundPolicy) {
            const credit = await issueCredit(admin, appt, outcome.refundCents, refundPolicy.creditDays)
            if (credit) {
                record.credit_code = credit.code
                record.credit_expires_at = credit.expiresAt
            } else record.refund_error = 'The credit could not be created.'
        } else if (biz?.stripe_acc_id) {
            const res = await refundCore({
                appt,
                stripeAccountId: biz.stripe_acc_id,
                scope: 'CUSTOM',
                amount: outcome.refundCents,
                reason: opts.by === 'business' ? 'business_cancelled' : 'policy_refund',
                note: opts.by === 'business' ? 'Business cancelled: full refund' : `Cancellation policy: ${outcome.percent}% back with ${Math.floor(outcome.noticeHours)} hours' notice`,
                idempotencyPrefix: `cancel-${appt.id}`,
                initiatedBy: null,
            })
            if (res.ok) {
                record.refunded_cents = res.refundedNow
                record.refund_pending = res.pending
                record.refund_error = res.failure
            } else record.refund_error = res.error
        } else record.refund_error = 'Payments aren’t set up, so the refund couldn’t be sent.'
    }

    // 2. Late cancellation fee to the saved card.
    if (outcome && outcome.lateFeeCents > 0 && biz?.stripe_acc_id) {
        const fee = await chargeLateCancelFee(admin, appt, biz.stripe_acc_id, outcome.lateFeeCents)
        record.late_fee_status = fee.ok ? 'succeeded' : 'failed'
        record.late_fee_error = fee.ok ? null : fee.error
    }

    await admin.from('appointments').update({ cancellation: record as any }).eq('id', appt.id)

    // 3. Tell the client what happened to their money.
    if (client.email && (record.refunded_cents > 0 || record.credit_code || record.late_fee_status === 'succeeded' || (outcome && outcome.keptCents > 0))) {
        await AppointmentEmails.sendRefundIssued({
            ...emailBase,
            amountRefunded: record.refunded_cents,
            pending: record.refund_pending,
            cancelled: true,
            credit: record.credit_code ? { code: record.credit_code, cents: record.refund_cents, expiresAt: record.credit_expires_at } : null,
            lateFeeCents: record.late_fee_status === 'succeeded' ? record.late_fee_cents : 0,
            explanation: record.explanation,
        }).catch(err => console.error('settleCancellation: email failed:', err?.message))
    }

    // 4. And the business, especially when something needs their attention.
    const name = `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim() || 'A client'
    const parts: string[] = []
    if (record.refunded_cents) parts.push(`${fmt(record.refunded_cents)} was refunded${record.refund_pending ? ' (processing)' : ''}`)
    if (record.credit_code) parts.push(`${fmt(record.refund_cents)} was given as credit (${record.credit_code})`)
    if (outcome && outcome.keptCents > 0) parts.push(`you kept ${fmt(outcome.keptCents)}`)
    if (record.late_fee_status === 'succeeded') parts.push(`a ${fmt(record.late_fee_cents)} late cancellation fee was charged`)
    const problems: string[] = []
    if (record.refund_error) problems.push(`The ${fmt(record.refund_cents)} refund owed under your policy didn't go through (${record.refund_error}). Issue it from the appointment.`)
    if (record.late_fee_status === 'failed') problems.push(`The late cancellation fee couldn't be charged: ${record.late_fee_error}`)
    if (parts.length || problems.length) {
        await notifyBusiness(admin, {
            title: problems.length ? 'Refund needs attention' : 'Cancellation settled',
            body: `${opts.by === 'client' ? `${name} cancelled their ${serviceName} appointment` : `You cancelled ${name}'s ${serviceName} appointment`}${parts.length ? `: ${parts.join(', ')}.` : '.'}${problems.length ? ` ${problems.join(' ')}` : ''}`,
            business_id: appt.business,
            type: 'refund-issued',
            appointment_id: appt.id,
        // A cancellation already alerts them; only a problem needs another.
        }, { quiet: !problems.length }).then(({ error }) => { if (error) console.error('settleCancellation: notification failed:', error.message) })
    }
    return record
}

/** Credit instead of cash: a reward code worth the refund, for this client's next booking. */
async function issueCredit(admin: Admin, appt: AppointmentRow, cents: number, days: number): Promise<{ code: string; expiresAt: string } | null> {
    const expiresAt = new Date(Date.now() + days * 86_400_000).toISOString()
    // Rewards belong to the client's client_users row (appointments.client is a different id).
    const cm = (appt.client_metadata ?? {}) as { firstName?: string; lastName?: string; email?: string; phoneNumber?: string }
    const client = await upsertBusinessClientAsAdmin({
        first_name: cm.firstName ?? '', last_name: cm.lastName ?? '', email: cm.email ?? '', phone_number: cm.phoneNumber ?? '',
    }, appt.business)
    if (!client.ok) { console.error('issueCredit: no client record:', client.reason); return null }
    for (let attempt = 0; attempt < 5; attempt++) {
        const { data: code } = await admin.rpc('loyalty_new_code' as any)
        if (typeof code !== 'string') break
        const { error } = await admin.from('loyalty_rewards').insert({
            business_id: appt.business,
            client_id: client.clientId,
            code,
            reward_type: 'amount_off',
            value: cents,
            source: 'refund_credit',
            expires_at: expiresAt,
        })
        if (!error) return { code, expiresAt }
        if (error.code !== '23505') { console.error('issueCredit:', error.message); break }
    }
    return null
}

/** Charges the agreed late cancellation fee once (claimed first, like no-show fees). */
async function chargeLateCancelFee(admin: Admin, appt: AppointmentRow, stripeAccount: string, cents: number): Promise<{ ok: true } | { ok: false; error: string }> {
    const { data: claimed } = await admin.from('appointments')
        .update({ late_cancel_fee_status: 'processing', late_cancel_fee_error: null })
        .eq('id', appt.id)
        .or('late_cancel_fee_status.is.null,late_cancel_fee_status.eq.failed')
        .select('id')
    if (!claimed?.length) return { ok: false, error: 'The fee was already charged.' }
    const card = await savedCardFor(appt, stripeAccount)
    if (!card) {
        await admin.from('appointments').update({ late_cancel_fee_status: 'failed', late_cancel_fee_error: 'No saved card.' }).eq('id', appt.id)
        return { ok: false, error: "The client's card wasn't saved when they booked." }
    }
    const cm = (appt.client_metadata ?? {}) as { email?: string }
    try {
        const charge = await chargeSavedCard({
            stripeAccount,
            card,
            cents,
            tier: await getFeeTier(admin, appt.business),
            receiptEmail: cm.email,
            description: `Late cancellation fee — ${(appt.service_data as { name?: string } | null)?.name ?? 'appointment'}`,
            metadata: { purpose: 'LATE_CANCEL_FEE', appointment_id: appt.id, businessId: appt.business },
            idempotencyKey: `late-cancel-fee-${appt.id}`,
        })
        await admin.from('appointments').update({
            late_cancel_fee_status: 'succeeded',
            late_cancel_fee_cents: cents,
            late_cancel_fee_charge_id: charge.id,
            paid_amount: Number(appt.paid_amount ?? 0) + cents,
        }).eq('id', appt.id)
        return { ok: true }
    } catch (err: any) {
        const message = String(err?.message ?? 'The charge failed.').slice(0, 300)
        await admin.from('appointments').update({ late_cancel_fee_status: 'failed', late_cancel_fee_error: message }).eq('id', appt.id)
        return { ok: false, error: message }
    }
}
