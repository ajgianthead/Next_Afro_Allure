// Loads a business's custom message wording for senders (the app and
// Trigger.dev tasks). Not a server action. Any problem means the defaults.

import { DateTime } from 'luxon'
import { customEmailIntro, customSmsText, parseCustomMessages, type CustomMessages, type MessageType, type MessageValues } from './messages'

type Db = { from: (table: string) => any }

export interface MessageSettings { messages: CustomMessages; growth: boolean }

export async function loadMessageSettings(db: Db, businessId: string): Promise<MessageSettings> {
    try {
        const { data } = await db.from('business_users').select('account_settings, plan_type').eq('business_id', businessId).maybeSingle()
        return { messages: parseCustomMessages((data?.account_settings as any)?.messages), growth: data?.plan_type === 'GROWTH' }
    } catch {
        return { messages: {}, growth: false }
    }
}

/** Tag values for an appointment, in the business's timezone. */
export function messageValues(p: { clientFirstName?: string | null; service: string; start?: string | null; timezone?: string | null; businessName: string }): MessageValues {
    const dt = p.start ? DateTime.fromISO(p.start, { setZone: true }).setZone(p.timezone || 'America/New_York') : null
    return {
        clientFirstName: (p.clientFirstName ?? '').trim(),
        service: p.service,
        date: dt?.isValid ? dt.toFormat('ccc, LLL d') : '',
        time: dt?.isValid ? dt.toFormat('h:mm a') : '',
        businessName: p.businessName,
    }
}

/** The custom email opening for a message, or undefined for the default. */
export async function emailIntroFor(db: Db, businessId: string, type: MessageType, values: MessageValues): Promise<string | undefined> {
    const s = await loadMessageSettings(db, businessId)
    return customEmailIntro(s.messages, type, values, s.growth) ?? undefined
}

/** The custom text sentence for a message, or null for the default. */
export async function smsTextFor(db: Db, businessId: string, type: MessageType, values: MessageValues): Promise<string | null> {
    const s = await loadMessageSettings(db, businessId)
    return customSmsText(s.messages, type, values, s.growth)
}
