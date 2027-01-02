'use server'

import { after } from 'next/server'
import { Resend } from 'resend'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { runConfirmationSideEffects } from '@/features/shared/appointments/confirmation'
import { notifyWaitlistOfOpening } from '@/features/waitlist/server/notify'
import { cleanDeclineMessage, isOpenRequest } from '../requests'
import { releaseDiscount, sendRequestEmail } from './notify'

export type RequestAnswer = { ok: true } | { ok: false; error: string }

const GONE = 'This request was already answered, cancelled or expired. Refresh to see the latest.'
const FAILED = 'Something went wrong. Please try again.'

/** The request, only if it belongs to the signed-in business and is still waiting. */
async function loadOwnRequest(appointmentId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Please sign in again.' } as const
    const { data: business } = await supabase
        .from('business_users')
        .select('business_id, business_name, email, url_name, account_settings, completed_stripe_onboarding')
        .eq('user_id', user.id)
        .single()
    if (!business) return { error: 'Please sign in again.' } as const
    const admin = createAdminClient()
    const { data: appt } = await admin.from('appointments').select('*')
        .eq('id', appointmentId).eq('business', business.business_id).maybeSingle()
    if (!appt) return { error: 'Appointment not found.' } as const
    if (!isOpenRequest(appt)) return { error: GONE } as const
    return { admin, business, appt } as const
}

/** Books the appointment and tells the client (confirmation email, text and reminders, as for any booking). */
export async function acceptBookingRequestAction(appointmentId: string): Promise<RequestAnswer> {
    try {
        const own = await loadOwnRequest(appointmentId)
        if ('error' in own) return { ok: false, error: own.error! }
        const { admin, business, appt } = own
        if (Date.parse(appt.start) <= Date.now()) return { ok: false, error: 'This time has already passed, so the request can’t be accepted.' }

        const { data: rows, error } = await admin.from('appointments')
            .update({ status: 'CONFIRMED', approval_outcome: 'accepted' })
            .eq('id', appt.id).eq('status', 'PENDING').is('approval_outcome', null)
            .select('id')
        if (error) throw new Error(error.message)
        if (!rows?.length) return { ok: false, error: GONE }

        const cm = (appt.client_metadata ?? {}) as Record<string, any>
        await runConfirmationSideEffects({
            id: appt.id,
            start: appt.start,
            end: appt.end,
            serviceName: (appt.service_data as any)?.name ?? 'Appointment',
            clientMetadata: {
                firstName: cm.firstName ?? '', lastName: cm.lastName ?? '', email: cm.email ?? '',
                phoneNumber: cm.phoneNumber ?? '', smsConsent: cm.smsConsent === true,
            },
        }, {
            id: business.business_id,
            name: business.business_name,
            email: business.email,
            accountSettings: business.account_settings,
            completedStripeOnboarding: !!business.completed_stripe_onboarding,
        })
        return { ok: true }
    } catch (err) {
        console.error('acceptBookingRequestAction:', err)
        return { ok: false, error: FAILED }
    }
}

/** Turns the request down: the client gets an email (with an optional note) and the time opens up. */
export async function declineBookingRequestAction(appointmentId: string, message?: string): Promise<RequestAnswer> {
    try {
        const own = await loadOwnRequest(appointmentId)
        if ('error' in own) return { ok: false, error: own.error! }
        const { admin, business, appt } = own
        const note = cleanDeclineMessage(message)

        const { data: rows, error } = await admin.from('appointments')
            .update({ status: 'CANCELLED', approval_outcome: 'declined', cancellation_reason: note ? [note] : [] })
            .eq('id', appt.id).eq('status', 'PENDING').is('approval_outcome', null)
            .select('id')
        if (error) throw new Error(error.message)
        if (!rows?.length) return { ok: false, error: GONE }

        await Promise.all([
            releaseDiscount(admin, appt),
            sendRequestEmail({ supabase: admin, resend: new Resend(process.env.RESEND_API_KEY) }, 'declined', appt, business, note),
        ])
        after(() => notifyWaitlistOfOpening(appt.id))
        return { ok: true }
    } catch (err) {
        console.error('declineBookingRequestAction:', err)
        return { ok: false, error: FAILED }
    }
}
