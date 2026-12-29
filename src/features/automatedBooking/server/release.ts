'use server'

// "Tell me when bookings open" on the booking page, for businesses that open
// a month at a time. The hourly booking-release task emails the client when
// the release passes. A Growth feature.

import { DateTime } from 'luxon'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { guardPublicAction } from '@/lib/abuse/guard'
import { effectivePlanType } from '@/lib/beta'
import { getBusinessTimezone } from '@/lib/businessTimezone'
import { parseBookingWindow, windowState } from '../bookingWindow'

type Result = { ok: true; data: { at: string } } | { ok: false; error: string }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function signupForReleaseAction(input: { businessId: string; email: string; firstName: string; turnstileToken: string | null }): Promise<Result> {
    const businessId = String(input?.businessId ?? '')
    const blocked = await guardPublicAction('release-signup', {
        turnstileToken: input?.turnstileToken ?? null,
        perIp: { max: 10, window: '1 h' },
        perKey: { key: businessId, max: 200, window: '1 h' },
    })
    if (blocked) return { ok: false, error: blocked }
    const email = String(input?.email ?? '').trim().toLowerCase()
    if (!EMAIL.test(email)) return { ok: false, error: 'Enter your email address.' }

    const db = createAdminClient() as any
    const { data: biz } = await db.from('business_users').select('plan_type, booking_policies').eq('business_id', businessId).maybeSingle()
    if (!biz || effectivePlanType(biz.plan_type) !== 'GROWTH') return { ok: false, error: 'This business isn’t taking sign-ups right now.' }
    const { data: policy } = await db.from('business_policies').select('booking_window, book_ahead_value').eq('id', biz.booking_policies).maybeSingle()
    const tz = await getBusinessTimezone(businessId)
    const next = windowState(parseBookingWindow(policy?.booking_window), policy?.book_ahead_value, DateTime.now().setZone(tz)).nextRelease
    if (!next) return { ok: false, error: 'Booking is open now. Pick a time above.' }

    const { error } = await db.from('booking_release_signups').upsert({
        business_id: businessId,
        email,
        first_name: String(input.firstName ?? '').trim().slice(0, 60) || null,
        release_at: next.at.toUTC().toISO(),
    }, { onConflict: 'business_id,email,release_at', ignoreDuplicates: true })
    if (error) return { ok: false, error: 'Could not save. Please try again.' }
    return { ok: true, data: { at: next.at.toISO()! } }
}
