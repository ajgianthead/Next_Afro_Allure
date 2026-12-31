'use server'

import { DateTime } from 'luxon'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import { toE164 } from '@/lib/sms/phone'
import { twilioConfigured } from '@/lib/sms/twilio'
import { effectivePlanType } from '@/lib/beta'
import { SMS_MONTHLY_TEXTS } from '../plans'

export type SmsStatus = {
    /** Texting is set up on AfroAllure's side (Twilio). False = coming soon. */
    available: boolean
    growth: boolean
    /** The business's "text my clients" switch. */
    clientTexts: boolean
    sentThisMonth: number
    limit: number
    smsPhone: string | null
    smsBusinessTexts: boolean
}

type Result = { ok: true } | { ok: false; error: string }

async function ownBusiness() {
    const businessId = await requireOwnBusinessId()
    const { data: biz } = await createAdminClient()
        .from('business_users')
        .select('business_id, plan_type, sms_enabled, sms_phone, sms_business_texts')
        .eq('business_id', businessId)
        .single()
    if (!biz) throw new Error('Business not found')
    return biz
}

export async function getSmsStatus(): Promise<SmsStatus> {
    const biz = await ownBusiness()
    const month = DateTime.utc().startOf('month').toISODate()!
    const { data: usage } = await createAdminClient()
        .from('sms_usage')
        .select('sent')
        .eq('business_id', biz.business_id)
        .eq('month', month)
        .maybeSingle()
    return {
        available: twilioConfigured(),
        growth: effectivePlanType(biz.plan_type as any) === 'GROWTH',
        clientTexts: biz.sms_enabled !== false,
        sentThisMonth: usage?.sent ?? 0,
        limit: SMS_MONTHLY_TEXTS,
        smsPhone: biz.sms_phone ?? null,
        smsBusinessTexts: biz.sms_business_texts !== false,
    }
}

/** Client texts on/off, the business's own number, and whether to text the business. */
export async function updateSmsSettings(input: { clientTexts: boolean; smsPhone: string; smsBusinessTexts: boolean }): Promise<Result> {
    const biz = await ownBusiness()
    const trimmed = input.smsPhone.trim()
    const phone = trimmed ? toE164(trimmed) : null
    if (trimmed && !phone) return { ok: false, error: 'Enter a US mobile number, like (404) 555-0123.' }
    const { error } = await createAdminClient()
        .from('business_users')
        .update({ sms_enabled: input.clientTexts === true, sms_phone: phone, sms_business_texts: input.smsBusinessTexts === true })
        .eq('business_id', biz.business_id)
    if (error) return { ok: false, error: 'Could not save. Please try again.' }
    return { ok: true }
}
