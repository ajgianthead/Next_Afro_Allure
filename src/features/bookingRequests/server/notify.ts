// Emails about booking requests, plus giving a discount back. Relative
// imports only: the expiry runs inside Trigger.dev, which doesn't resolve the
// app's path aliases.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Resend } from 'resend'
import BookingRequest, { bookingRequestSubject, type BookingRequestKind } from '../../../../emails/booking-request'
import { resolveTimezone, toZonedISO } from '../../../lib/timezone'
import { businessEmail } from '../../../lib/email/brand'
import { bookingUrl } from '../../../lib/bookingUrl'
import { describeSelectedOptions, type SelectedOptions } from '../../services/pricing'

const FROM = 'notifications <noreply@reminder.afroallure.co>'
const FROM_BUSINESS = 'Booking Alert <noreply@reminder.afroallure.co>'

export interface RequestAppointment {
    id: string
    business: string
    start: string
    end: string
    client_metadata: unknown
    service_data: unknown
    selected_options?: unknown
    deal_id?: string | null
    loyalty_reward_id?: string | null
}

export interface RequestBusiness {
    business_name: string | null
    email: string | null
    url_name: string | null
    account_settings: unknown
}

/** Sends one request email. Never throws: the booking is already saved. */
export async function sendRequestEmail(
    deps: { supabase: SupabaseClient<any, any, any>; resend: Resend },
    kind: BookingRequestKind,
    appt: RequestAppointment,
    business: RequestBusiness,
    message?: string | null,
): Promise<boolean> {
    try {
        const client = (appt.client_metadata ?? {}) as { firstName?: string; lastName?: string; email?: string }
        const toBusiness = kind === 'new' || kind === 'missed'
        const to = toBusiness ? business.email : client.email
        if (!to) return false
        const tz = resolveTimezone((business.account_settings as any)?.timezone)
        const options = describeSelectedOptions((appt.selected_options ?? null) as SelectedOptions | null)
        const name = (appt.service_data as { name?: string } | null)?.name ?? 'Appointment'
        const element = BookingRequest({
            kind,
            socials: { instagram: 'https://instagram.com/afroallure_' },
            serviceName: options ? `${name} — ${options}` : name,
            clientData: { firstName: client.firstName ?? '', lastName: client.lastName ?? '' },
            businessData: { id: appt.business, name: business.business_name ?? 'Your stylist' },
            appointmentData: { id: appt.id, start: toZonedISO(appt.start, tz), end: toZonedISO(appt.end, tz) },
            message: message || null,
            bookUrl: business.url_name ? bookingUrl(business.url_name, '/book') : null,
        })
        const { error } = await deps.resend.emails.send({
            from: toBusiness ? FROM_BUSINESS : FROM,
            to,
            subject: bookingRequestSubject(kind, business.business_name ?? 'your stylist'),
            ...(toBusiness ? { react: element } : await businessEmail(deps.supabase as any, appt.business, element)),
        })
        if (error) throw new Error(error.message)
        return true
    } catch (err: any) {
        console.error(`Booking request email (${kind}) failed for ${appt.id}:`, err?.message)
        return false
    }
}

/**
 * A request that didn't become a booking gives its discount back: the deal's
 * use count, and the client's own reward code so they can use it again.
 */
export async function releaseDiscount(supabase: SupabaseClient<any, any, any>, appt: { id: string; deal_id?: string | null; loyalty_reward_id?: string | null }): Promise<void> {
    if (appt.deal_id) {
        const { error } = await supabase.rpc('deal_unuse', { p_deal: appt.deal_id })
        if (error) console.error('deal_unuse failed:', error.message)
    }
    if (appt.loyalty_reward_id) {
        const { data: freed, error } = await supabase.from('loyalty_rewards')
            .update({ status: 'available', used_at: null, used_appointment_id: null, used_amount_cents: null })
            .eq('id', appt.loyalty_reward_id).eq('used_appointment_id', appt.id).eq('status', 'used')
            .select('id')
        if (error) console.error('Giving a reward back failed:', error.message)
        if (freed?.length) await supabase.from('loyalty_ledger').delete().eq('appointment_id', appt.id).eq('kind', 'redeem').eq('reward_id', appt.loyalty_reward_id)
    }
}
