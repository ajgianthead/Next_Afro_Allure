import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { logAdminAction } from '@/features/admin/server/audit'
import type { Database } from '../../../../lib/database.types'
import { effectivePlanType, type PlanType } from '@/lib/beta'
import { AddressErrors, BusinessAddress, normalizeBusinessAddress, validateBusinessAddress } from '@/lib/businessAddress'
import { isValidTimezone } from '@/lib/timezone'
import { STARTER_LIMITS } from '@/features/billing/plans'
import type { AvailabilityData, TimeRange, WeekDay } from '@/features/availability/utils'
import { createAvailabilityAction, deleteAvailabilityAction, updateAvailabilityAction } from '@/features/availability/server/actions'
import { createServiceAction, deleteServiceAction, updateServiceAction } from '@/features/services/server/actions'
import { parseStyleOptions, type StyleOptions } from '@/features/services/pricing'
import { serviceFormProblem } from '@/features/services/serviceForm'
import type { ServiceData } from '@/features/services/types'
import { isUntouchedExampleService, progressKey, scheduleProblem, type SavedWelcomeStep } from '../progress'

// The welcome setup's saves, shared by its server actions (the owner, or an
// admin doing a done-for-you setup) and by the free booking site signup, which
// saves what a visitor filled in before they had an account.

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }
export type Supabase = SupabaseClient<Database>

export const SETUP_FIELDS = 'business_id, business_name, url_name, plan_type, account_settings, tours_completed, default_availability, booking_policies'

export interface SetupContext {
    supabase: Supabase
    business: {
        business_id: string
        plan_type: PlanType | null
        account_settings: unknown
        default_availability: string | null
    }
    /** Set when an admin is doing the setup: changes are logged, and their browser's timezone isn't used. */
    adminEmail: string | null
}

const STYLE_OPTIONS_OFF: StyleOptions = { enabled: false, sizes: [], lengths: [], grid: {}, hair: { mode: 'none', price: 0, note: '' } }

/** An admin's setup change goes in the business's admin history. */
async function logSetup(ctx: SetupContext, action: string) {
    if (ctx.adminEmail) await logAdminAction(ctx.adminEmail, ctx.business.business_id, action)
}

/** Records finished steps in tours_completed (read fresh so nothing else is lost). */
export async function markDone(supabase: Supabase, businessId: string, keys: string[]) {
    const { data } = await supabase.from('business_users').select('tours_completed').eq('business_id', businessId).single()
    const existing = (data?.tours_completed as Record<string, boolean>) ?? {}
    const merged = { ...existing, ...Object.fromEntries(keys.map(k => [k, true])) }
    await supabase.from('business_users').update({ tours_completed: merged }).eq('business_id', businessId)
}
export const markStep = (supabase: Supabase, businessId: string, step: SavedWelcomeStep) => markDone(supabase, businessId, [progressKey(step)])

const toTimePoint = (t: any) => (t && Number.isFinite(Number(t.hour)) ? { hour: Number(t.hour), minute: Number(t.minute ?? 0) } : null)

export function normalizeWeek(week: unknown): WeekDay[] {
    const days = Array.isArray(week) ? week : []
    return Array.from({ length: 7 }, (_, i) => {
        const day: any = days[i] ?? {}
        const ranges: TimeRange[] = Array.isArray(day.timeRanges) && day.timeRanges.length
            ? day.timeRanges.map((r: any) => ({ start: toTimePoint(r?.start), end: toTimePoint(r?.end) }))
            : [{ start: { hour: 9, minute: 0 }, end: { hour: 17, minute: 0 } }]
        return { isChecked: !!day.isChecked, timeRanges: ranges }
    })
}

function toSchedule(row: { id: string; availability_data: unknown }): AvailabilityData {
    const data = (row.availability_data ?? {}) as any
    return {
        id: row.id,
        name: String(data.name ?? ''),
        week: normalizeWeek(data.week),
        specificDates: data.specificDates && typeof data.specificDates === 'object' ? data.specificDates : {},
    }
}

export async function loadSchedules(supabase: Supabase, businessId: string) {
    const { data } = await supabase.from('availabilities').select('id, availability_data').eq('business_id', businessId).order('created_at', { ascending: true })
    return (data ?? []).map(toSchedule)
}

export async function loadServices(supabase: Supabase, businessId: string) {
    const { data } = await supabase.from('services').select('*').eq('business', businessId).order('created_at', { ascending: true })
    return (data ?? []) as unknown as ServiceData[]
}

export type SaveLocationResult = { ok: true } | { ok: false; error: string; fieldErrors?: AddressErrors }

/** Saves the business address (or "no fixed location") and the browser's timezone. */
export async function saveLocation(ctx: SetupContext, address: BusinessAddress, timezone: string): Promise<SaveLocationResult> {
    const { supabase, business } = ctx
    const fieldErrors = validateBusinessAddress(address, { required: true })
    if (Object.keys(fieldErrors).length > 0) {
        return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors }
    }

    const settings = (business.account_settings ?? {}) as Record<string, any>
    const { error } = await supabase
        .from('business_users')
        .update({
            account_settings: {
                ...settings,
                business_address: normalizeBusinessAddress(address),
                ...(!ctx.adminEmail && isValidTimezone(timezone) ? { timezone } : {}),
            } as any,
        })
        .eq('business_id', business.business_id)
    if (error) return { ok: false, error: 'Could not save your address. Please try again.' }
    await markStep(supabase, business.business_id, 'location')
    await logSetup(ctx, 'setup_location')
    return { ok: true }
}

/**
 * Saves the weekly schedules: edits existing ones, adds new ones (more than
 * one needs Growth) and removes the ones taken out in the modal.
 */
export async function saveHours(ctx: SetupContext, schedules: AvailabilityData[], removedIds: string[]): Promise<Result<AvailabilityData[]>> {
    const { supabase, business } = ctx
    const businessId = business.business_id

    if (!schedules.length) return { ok: false, error: 'Add your working hours.' }
    for (const schedule of schedules) {
        const problem = scheduleProblem(schedule)
        if (problem) return { ok: false, error: schedules.length > 1 ? `${schedule.name || 'A schedule'}: ${problem}` : problem }
    }
    const isStarter = effectivePlanType(business.plan_type) === 'STARTER'
    if (isStarter && schedules.length > STARTER_LIMITS.availabilitySchedules) {
        return { ok: false, error: 'Starter includes one schedule. Upgrade to Growth to add more.' }
    }

    const existingIds = new Set((await loadSchedules(supabase, businessId)).map(s => s.id))
    const keptIds = new Set(schedules.map(s => s.id))
    const defaultId = business.default_availability && keptIds.has(business.default_availability)
        ? business.default_availability
        : schedules[0].id

    try {
        for (const schedule of schedules) {
            const data = { id: schedule.id, name: schedule.name.trim(), week: normalizeWeek(schedule.week), specificDates: schedule.specificDates ?? {} }
            if (existingIds.has(schedule.id)) {
                await updateAvailabilityAction(businessId, data, schedule.id, defaultId, supabase)
            } else {
                await createAvailabilityAction(businessId, data, supabase)
            }
        }
        if (defaultId !== business.default_availability) {
            await supabase.from('business_users').update({ default_availability: defaultId }).eq('business_id', businessId)
        }
        // Removed last, once the default points at a schedule that's staying.
        for (const id of removedIds) {
            if (existingIds.has(id) && !keptIds.has(id)) await deleteAvailabilityAction(businessId, id, supabase)
        }
    } catch (error: any) {
        const message = String(error?.message ?? '')
        if (message === 'AVAILABILITY_LIMIT_REACHED') return { ok: false, error: 'Starter includes one schedule. Upgrade to Growth to add more.' }
        if (message.includes('attached services')) return { ok: false, error: 'A schedule you removed still has services on it. Move those services first.' }
        console.error('Welcome hours save failed:', error)
        return { ok: false, error: 'Could not save your hours. Please try again.' }
    }

    await markStep(supabase, businessId, 'hours')
    await logSetup(ctx, 'setup_hours')
    return { ok: true, data: await loadSchedules(supabase, businessId) }
}

/**
 * Saves the services from the welcome setup. `knownIds` are the saved
 * services the modal showed; any of those no longer in the list are deleted.
 * The signup example service is removed while it's still untouched.
 */
export async function saveServices(ctx: SetupContext, services: ServiceData[], knownIds: string[]): Promise<Result<ServiceData[]>> {
    const { supabase, business } = ctx
    const businessId = business.business_id

    if (!services.length) return { ok: false, error: 'Add at least one service.' }
    for (const service of services) {
        const problem = serviceFormProblem(service, parseStyleOptions(service.style_options) ?? STYLE_OPTIONS_OFF)
            ?? (service.length > 0 ? null : 'Set how long this service takes.')
        if (problem) return { ok: false, error: `${service.name.trim() || 'A service'}: ${problem}` }
    }

    const [schedules, existing] = await Promise.all([loadSchedules(supabase, businessId), loadServices(supabase, businessId)])
    if (!schedules.length) return { ok: false, error: 'Add your working hours first.' }
    const scheduleIds = new Set(schedules.map(s => s.id))
    const fallbackSchedule = business.default_availability && scheduleIds.has(business.default_availability) ? business.default_availability : schedules[0].id
    const existingById = new Map(existing.map(s => [s.id, s]))
    const listedIds = new Set(services.map(s => s.id))

    try {
        for (const service of services) {
            const payload: ServiceData = {
                ...service,
                name: service.name.trim(),
                description: service.description ?? '',
                business: businessId,
                addons: Array.isArray(service.addons) ? service.addons : [],
                categories: Array.isArray(service.categories) ? service.categories : [],
                availability: scheduleIds.has(service.availability) ? service.availability : fallbackSchedule,
            }
            if (existingById.has(service.id)) await updateServiceAction(businessId, payload, supabase)
            else await createServiceAction(businessId, payload, supabase)
        }
        const toRemove = existing.filter(s => !listedIds.has(s.id) && (knownIds.includes(s.id) || isUntouchedExampleService(s)))
        for (const service of toRemove) await deleteServiceAction(businessId, service.id, supabase)
    } catch (error: any) {
        console.error('Welcome services save failed:', error)
        return { ok: false, error: 'Could not save your services. Please try again.' }
    }

    await markStep(supabase, businessId, 'services')
    await logSetup(ctx, 'setup_services')
    return { ok: true, data: await loadServices(supabase, businessId) }
}
