'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/utils/supabase/server'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import { effectivePlanType } from '@/lib/beta'
import { MESSAGE_DEFS, messageProblem, parseCustomMessages, type CustomMessages } from '../messages'

export interface ReminderSettingsInput {
    notifications: { email: boolean; email_24: boolean; email_1: boolean }
    app_reminders: { email_24: boolean; email_1: boolean }
    messages: CustomMessages
}

type Result = { ok: true } | { ok: false; error: string }

const bool = (v: unknown) => v === true

/** Booking Settings → Reminders & messages. Merges into account_settings; other keys are kept. */
export async function saveMessageSettingsAction(input: ReminderSettingsInput): Promise<Result> {
    const businessId = await requireOwnBusinessId()
    const supabase = await createClient()
    const { data: existing } = await supabase
        .from('business_users')
        .select('account_settings, plan_type')
        .eq('business_id', businessId)
        .maybeSingle()
    if (!existing) return { ok: false, error: 'Business not found.' }
    const growth = effectivePlanType(existing.plan_type as any) === 'GROWTH'
    const current = (existing.account_settings ?? {}) as Record<string, any>

    // Custom wording is Growth; on Starter whatever was saved stays (unused) for when they upgrade.
    let messages = parseCustomMessages(current.messages)
    if (growth) {
        messages = parseCustomMessages(input.messages)
        for (const def of MESSAGE_DEFS) {
            const m = messages[def.type]
            const emailProblem = m?.email ? messageProblem(m.email, 'email') : null
            if (emailProblem) return { ok: false, error: `${def.label} email: ${emailProblem}` }
            const smsProblem = m?.sms ? messageProblem(m.sms, 'sms') : null
            if (smsProblem) return { ok: false, error: `${def.label} text: ${smsProblem}` }
            if (m?.sms && !def.sms) delete m.sms
        }
    }

    const merged = {
        ...current,
        notifications: {
            ...(current.notifications ?? {}),
            email: bool(input.notifications?.email),
            // Reminder emails to the business and clients are Growth; Starter keeps what it had.
            email_24: growth ? bool(input.notifications?.email_24) : bool(current.notifications?.email_24),
            email_1: growth ? bool(input.notifications?.email_1) : bool(current.notifications?.email_1),
        },
        app_reminders: growth
            ? { ...(current.app_reminders ?? {}), email_24: bool(input.app_reminders?.email_24), email_1: bool(input.app_reminders?.email_1) }
            : (current.app_reminders ?? { email_24: false, email_1: false }),
        messages,
    }
    const { error } = await supabase
        .from('business_users')
        .update({ account_settings: merged as any })
        .eq('business_id', businessId)
    if (error) return { ok: false, error: 'Could not save. Please try again.' }
    revalidatePath('/dashboard/booking-settings/messages')
    return { ok: true }
}
