'use server'

import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { adminUser } from '@/lib/auth/requireFounder'
import { logAdminAction } from '@/features/admin/server/audit'
import type { Database } from '../../../../lib/database.types'
import { effectivePlanType, type PlanType } from '@/lib/beta'
import type { BusinessAddress } from '@/lib/businessAddress'
import type { AvailabilityData } from '@/features/availability/utils'
import type { ServiceData } from '@/features/services/types'
import { parseSiteData, type SiteData } from '@/features/siteBuilder/siteData'
import { isValidBookAhead } from '../progress'
import { loadSchedules, loadServices, markDone, markStep, saveHours, saveLocation, saveServices, SETUP_FIELDS, type Result, type SaveLocationResult, type Supabase } from './setupSteps'

export type { SaveLocationResult } from './setupSteps'

export interface WelcomePolicy {
    cancelDayLimit: number
    rescheduleDayLimit: number
    rescheduleLimit: number
    bookAheadValue: string
    readBeforeBooking: string
}

export interface WelcomeSetupData {
    businessId: string
    businessName: string
    urlName: string
    planType: PlanType
    address: Partial<BusinessAddress> | null
    toursCompleted: Record<string, boolean>
    schedules: AvailabilityData[]
    services: ServiceData[]
    policy: WelcomePolicy
    /** Settings of an existing template site, to start the website step from. */
    site: SiteData | null
}

const SIGNED_OUT = 'You are signed out. Please sign in again.'

async function ownBusiness(supabase: Supabase) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data } = await supabase
        .from('business_users')
        .select(SETUP_FIELDS)
        .eq('user_id', user.id)
        .single()
    return data
}

/**
 * Whose business a setup action works on: the signed-in owner's, or, with
 * `asBusinessId`, any business when the signed-in user is an admin setting it
 * up for them (done-for-you setup). The admin writes with the service role,
 * since row-level security only lets owners write their own rows.
 */
async function setupContext(asBusinessId?: string) {
    if (asBusinessId) {
        const admin = await adminUser()
        if (!admin) return null
        const supabase = createAdminClient() as unknown as Supabase
        const { data } = await supabase.from('business_users').select(SETUP_FIELDS).eq('business_id', asBusinessId).single()
        return data ? { supabase, business: data, adminEmail: admin.email as string | null } : null
    }
    const supabase = await createClient()
    const business = await ownBusiness(supabase)
    return business ? { supabase, business, adminEmail: null as string | null } : null
}

/** An admin's setup change goes in the business's admin history. */
async function logSetup(ctx: { business: { business_id: string }; adminEmail: string | null }, action: string) {
    if (ctx.adminEmail) await logAdminAction(ctx.adminEmail, ctx.business.business_id, action)
}


/** The active policy row (business_users.booking_policies), else the newest. */
async function activePolicyRow(supabase: Supabase, businessId: string, activeId: string | null) {
    if (activeId) {
        const { data } = await supabase.from('business_policies').select('*').eq('id', activeId).eq('business', businessId).maybeSingle()
        if (data) return data
    }
    const { data } = await supabase.from('business_policies').select('*').eq('business', businessId).order('created_at', { ascending: false }).limit(1)
    return data?.[0] ?? null
}

const toInt = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0)

export async function getWelcomeSetupAction(asBusinessId?: string): Promise<Result<WelcomeSetupData>> {
    const ctx = await setupContext(asBusinessId)
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    const { supabase, business } = ctx

    const [schedules, services, policyRow, editorRes] = await Promise.all([
        loadSchedules(supabase, business.business_id),
        loadServices(supabase, business.business_id),
        activePolicyRow(supabase, business.business_id, business.booking_policies),
        supabase.from('web_editors').select('type, site_data').eq('business_id', business.business_id).maybeSingle(),
    ])
    const editor = editorRes.data
    const settings = (business.account_settings ?? {}) as Record<string, any>
    return {
        ok: true,
        data: {
            businessId: business.business_id,
            businessName: business.business_name ?? '',
            urlName: business.url_name ?? '',
            planType: effectivePlanType(business.plan_type),
            address: settings.business_address ?? null,
            toursCompleted: (business.tours_completed as Record<string, boolean>) ?? {},
            schedules,
            services,
            policy: {
                cancelDayLimit: toInt(policyRow?.cancel_day_limit),
                rescheduleDayLimit: toInt(policyRow?.reschedule_day_limit),
                rescheduleLimit: toInt(policyRow?.reschedule_limit),
                bookAheadValue: policyRow?.book_ahead_value && isValidBookAhead(policyRow.book_ahead_value) ? policyRow.book_ahead_value : '1 month',
                readBeforeBooking: policyRow?.read_before_booking ?? '',
            },
            site: editor?.type === 'TEMPLATE' ? parseSiteData(editor.site_data) : null,
        },
    }
}

/** Saves the business address (or "no fixed location") and the browser's timezone. */
export async function saveWelcomeLocationAction(address: BusinessAddress, timezone: string, asBusinessId?: string): Promise<SaveLocationResult> {
    const ctx = await setupContext(asBusinessId)
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    return saveLocation(ctx, address, timezone)
}

/**
 * Saves the weekly schedules: edits existing ones, adds new ones (more than
 * one needs Growth) and removes the ones taken out in the modal.
 */
export async function saveWelcomeHoursAction(schedules: AvailabilityData[], removedIds: string[], asBusinessId?: string): Promise<Result<AvailabilityData[]>> {
    const ctx = await setupContext(asBusinessId)
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    return saveHours(ctx, schedules, removedIds)
}

/**
 * Saves the services from the welcome setup. `knownIds` are the saved
 * services the modal showed; any of those no longer in the list are deleted.
 * The signup example service is removed while it's still untouched.
 */
export async function saveWelcomeServicesAction(services: ServiceData[], knownIds: string[], asBusinessId?: string): Promise<Result<ServiceData[]>> {
    const ctx = await setupContext(asBusinessId)
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    return saveServices(ctx, services, knownIds)
}

/**
 * Saves the cancellation, rescheduling and booking-window rules. Like the
 * Booking Settings page, it adds a new policy row and makes it the active
 * one; deposit, late-fee and no-show settings are carried over unchanged.
 */
export async function saveWelcomePoliciesAction(policy: WelcomePolicy, asBusinessId?: string): Promise<Result> {
    const ctx = await setupContext(asBusinessId)
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    const { supabase, business } = ctx
    const businessId = business.business_id

    const days = (v: number) => Number.isInteger(v) && v >= 0 && v <= 60
    if (!days(policy.cancelDayLimit) || !days(policy.rescheduleDayLimit)) return { ok: false, error: 'Use a number of days between 0 and 60.' }
    if (!Number.isInteger(policy.rescheduleLimit) || policy.rescheduleLimit < 0 || policy.rescheduleLimit > 20) {
        return { ok: false, error: 'Use a number of reschedules between 0 and 20.' }
    }
    if (!isValidBookAhead(policy.bookAheadValue)) return { ok: false, error: 'Pick how far ahead clients can book.' }

    const current = await activePolicyRow(supabase, businessId, business.booking_policies)
    const { id: _id, created_at: _created, updated_at: _updated, ...carried } = (current ?? {}) as Partial<Database['public']['Tables']['business_policies']['Row']>
    const { data: inserted, error } = await supabase
        .from('business_policies')
        .insert({
            deposit: { enabled: false, settings: { type: 'percent', value: 20 } },
            late_fee: { enabled: false },
            no_show: { enabled: false, level: 'strict' },
            ...carried,
            business: businessId,
            cancel_day_limit: policy.cancelDayLimit,
            reschedule_day_limit: policy.rescheduleDayLimit,
            reschedule_limit: policy.rescheduleLimit,
            book_ahead_value: policy.bookAheadValue,
            read_before_booking: policy.readBeforeBooking.slice(0, 5000),
        })
        .select('id')
        .single()
    if (error || !inserted) {
        console.error('Welcome policy save failed:', error)
        return { ok: false, error: 'Could not save your policies. Please try again.' }
    }
    await supabase.from('business_users').update({ booking_policies: inserted.id }).eq('business_id', businessId)
    await markStep(supabase, businessId, 'policies')
    await logSetup(ctx, 'setup_policies')
    return { ok: true, data: undefined }
}

/** Records the website step as done, whether the site was made or skipped. */
export async function markWelcomeWebsiteAction(asBusinessId?: string): Promise<Result> {
    const ctx = await setupContext(asBusinessId)
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    const { supabase, business } = ctx
    await markStep(supabase, business.business_id, 'website')
    return { ok: true, data: undefined }
}

/** Marks the welcome setup as finished, so the dashboard tour can start. */
export async function finishWelcomeAction(): Promise<Result> {
    const ctx = await setupContext()
    if (!ctx) return { ok: false, error: SIGNED_OUT }
    const { supabase, business } = ctx
    await markDone(supabase, business.business_id, ['welcome'])
    return { ok: true, data: undefined }
}
