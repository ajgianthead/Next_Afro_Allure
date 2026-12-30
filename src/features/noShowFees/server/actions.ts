'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import { getFeeTier } from '@/lib/businessPlan'
import { chargeSavedCard, savedCardFor } from './savedCard'

type Result<T = {}> = ({ ok: true } & T) | { ok: false; error: string }

export interface NoShowFeeInfo {
    /** A fee can be charged now. */
    chargeable: boolean
    /** Fee agreed at booking (cents), if any. */
    feeCents: number
    status: 'processing' | 'succeeded' | 'failed' | null
    chargedCents: number | null
    error: string | null
    /** Why it can't be charged, for the dashboard. */
    reason: string | null
}

async function loadDeposit(businessId: string, appointmentId: string) {
    const supabase = createAdminClient()
    const { data: appt } = await supabase
        .from('appointments')
        .select('id, business, status, deposit_charge_id, card_on_file, paid_deposit, paid_amount, client_metadata, service_data, no_show_fee_status, no_show_fee_cents, no_show_fee_error')
        .eq('id', appointmentId)
        .eq('business', businessId)
        .maybeSingle()
    if (!appt) return { supabase, appt: null, card: null, stripeAccount: null }
    const { data: biz } = await supabase.from('business_users').select('stripe_acc_id').eq('business_id', businessId).single()
    const stripeAccount = biz?.stripe_acc_id ?? null
    // The card saved with the deposit, or on its own when there was no deposit.
    const card = stripeAccount ? await savedCardFor(appt, stripeAccount) : null
    return { supabase, appt, card, stripeAccount }
}

export async function getNoShowFeeInfo(appointmentId: string): Promise<Result<{ info: NoShowFeeInfo }>> {
    let businessId: string
    try { businessId = await requireOwnBusinessId() } catch { return { ok: false, error: 'Please sign in again.' } }
    const { appt, card } = await loadDeposit(businessId, appointmentId)
    if (!appt) return { ok: false, error: 'Appointment not found.' }

    const feeCents = card?.noShowFeeCents ?? 0
    let reason: string | null = null
    if (!feeCents) reason = 'No no-show fee was agreed when this appointment was booked.'
    else if (!card) reason = "The client's card wasn't saved when they booked."
    else if (appt.status !== 'NO_SHOW') reason = 'Mark the appointment as a no-show first.'
    else if (appt.no_show_fee_status === 'succeeded' || appt.no_show_fee_status === 'processing') reason = 'The fee has already been charged.'

    return {
        ok: true,
        info: {
            chargeable: !reason,
            feeCents,
            status: (appt.no_show_fee_status as NoShowFeeInfo['status']) ?? null,
            chargedCents: appt.no_show_fee_cents ?? null,
            error: appt.no_show_fee_error ?? null,
            reason,
        },
    }
}

/**
 * Charges the no-show fee the client agreed to at booking, to the card they
 * paid their deposit with. Only for appointments marked NO_SHOW, only once.
 */
export async function chargeNoShowFee(appointmentId: string): Promise<Result<{ chargedCents: number }>> {
    let businessId: string
    try { businessId = await requireOwnBusinessId() } catch { return { ok: false, error: 'Please sign in again.' } }
    const { supabase, appt, card, stripeAccount } = await loadDeposit(businessId, appointmentId)
    if (!appt || !stripeAccount) return { ok: false, error: 'Appointment not found.' }
    if (appt.status !== 'NO_SHOW') return { ok: false, error: 'Mark the appointment as a no-show first.' }

    const feeCents = card?.noShowFeeCents ?? 0
    if (!feeCents || !card) return { ok: false, error: "There's no saved card or agreed fee for this appointment." }

    // Claim first so two clicks (or two tabs) can never charge twice.
    const { data: claimed } = await supabase
        .from('appointments')
        .update({ no_show_fee_status: 'processing', no_show_fee_error: null })
        .eq('id', appt.id)
        .eq('status', 'NO_SHOW')
        .or('no_show_fee_status.is.null,no_show_fee_status.eq.failed')
        .select('id')
    if (!claimed?.length) return { ok: false, error: 'The fee has already been charged.' }

    const cm = (appt.client_metadata ?? {}) as any
    const serviceName = (appt.service_data as any)?.name ?? 'appointment'
    const tier = await getFeeTier(supabase, businessId)
    try {
        const charge = await chargeSavedCard({
            stripeAccount,
            card: card!,
            cents: feeCents,
            tier,
            receiptEmail: cm.email,
            description: `No-show fee — ${serviceName}`,
            metadata: { purpose: 'NO_SHOW_FEE', appointment_id: appt.id, businessId },
            idempotencyKey: `no-show-fee-${appt.id}-${Date.now()}`,
        })

        await supabase.from('appointments').update({
            no_show_fee_status: 'succeeded',
            no_show_fee_cents: feeCents,
            no_show_fee_charge_id: charge.id,
            no_show_fee_charged_at: new Date().toISOString(),
            paid_amount: Number(appt.paid_amount ?? 0) + feeCents,
        }).eq('id', appt.id)
        revalidatePath('/dashboard/appointments')
        return { ok: true, chargedCents: feeCents }
    } catch (err: any) {
        // Card declined, needs authentication, etc. — record it so the business can retry or follow up.
        const message = err?.message ?? 'The charge failed.'
        await supabase.from('appointments').update({ no_show_fee_status: 'failed', no_show_fee_error: String(message).slice(0, 300) }).eq('id', appt.id)
        return { ok: false, error: message }
    }
}
