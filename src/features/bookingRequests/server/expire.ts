// Ends a booking request nobody answered. Scheduled when the request is made
// and run by src/trigger/expireBookingRequest.ts. Relative imports only: this
// runs inside Trigger.dev, which doesn't resolve the app's path aliases.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Resend } from 'resend'
import { DateTime } from 'luxon'
import { resolveTimezone } from '../../../lib/timezone'
import { isOpenRequest } from '../requests'
import { releaseDiscount, sendRequestEmail } from './notify'
import { notifyBusiness } from '../../../lib/notifications/notify'

export type ExpireRequestResult = 'expired' | 'answered' | 'not-yet' | 'missing'

export async function expireBookingRequest(
    deps: { supabase: SupabaseClient<any, any, any>; resend: Resend },
    appointmentId: string,
    nowMs: number = Date.now(),
): Promise<ExpireRequestResult> {
    const { supabase } = deps
    const { data: appt } = await supabase.from('appointments').select('*').eq('id', appointmentId).maybeSingle()
    if (!appt) return 'missing'
    if (!isOpenRequest(appt)) return 'answered'
    // A minute of slack for the scheduler's clock.
    if (Date.parse(appt.approval_expires_at) > nowMs + 60_000) return 'not-yet'

    // Only a row that's still waiting, so an accept at the same moment wins.
    const { data: flipped, error } = await supabase
        .from('appointments')
        .update({ status: 'CANCELLED', approval_outcome: 'expired' })
        .eq('id', appt.id)
        .eq('status', 'PENDING')
        .is('approval_outcome', null)
        .select('id')
    if (error) throw new Error(error.message)
    if (!flipped?.length) return 'answered'

    await releaseDiscount(supabase, appt)
    const { data: business } = await supabase
        .from('business_users')
        .select('business_name, email, url_name, account_settings')
        .eq('business_id', appt.business)
        .maybeSingle()
    if (!business) return 'expired'

    await Promise.all([
        sendRequestEmail(deps, 'expired', appt, business),
        sendRequestEmail(deps, 'missed', appt, business),
    ])
    const client = (appt.client_metadata ?? {}) as { firstName?: string; lastName?: string }
    const when = DateTime.fromISO(appt.start).setZone(resolveTimezone((business.account_settings as any)?.timezone)).toFormat("LLLL d 'at' h:mm a")
    const { error: noteError } = await notifyBusiness(supabase, {
        title: 'Booking request expired',
        body: `${client.firstName ?? ''} ${client.lastName ?? ''}'s request for ${(appt.service_data as any)?.name ?? 'an appointment'} on ${when} wasn't answered in time. The time is open again.`.trim(),
        business_id: appt.business,
        type: 'cancelled-booking',
        appointment_id: appt.id,
    })
    if (noteError) console.error('Expired request notification failed:', noteError.message)
    return 'expired'
}
