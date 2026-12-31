'use server'

import { randomBytes } from 'node:crypto'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import { effectivePlanType } from '@/lib/beta'
import { SITE_URL } from '@/lib/siteUrl'
import { normalizeCalendarUrl, refreshBusyCalendar } from './importBusy'

export interface CalendarSettings {
    feedUrl: string
    showNames: boolean
    importUrl: string
    importStatus: string | null
    importedAt: string | null
    upcomingBusy: number
    growth: boolean
}

type Result = { ok: true; settings: CalendarSettings } | { ok: false; error: string }

const newToken = () => randomBytes(24).toString('base64url')

async function ensureRow(businessId: string) {
    const db = createAdminClient() as any
    const { data } = await db.from('business_calendars').select('*').eq('business_id', businessId).maybeSingle()
    if (data?.feed_token) return data
    const { data: row, error } = await db.from('business_calendars')
        .upsert({ business_id: businessId, feed_token: newToken(), updated_at: new Date().toISOString() }, { onConflict: 'business_id' })
        .select('*').single()
    if (error) throw new Error('Calendar sync isn’t set up yet.')
    return row
}

/** Everything the Calendar sync page shows (creates the feed link the first time). */
export async function loadCalendarSettings(): Promise<CalendarSettings> {
    const businessId = await requireOwnBusinessId()
    const db = createAdminClient() as any
    const row = await ensureRow(businessId)
    const [{ data: biz }, { count }] = await Promise.all([
        db.from('business_users').select('plan_type').eq('business_id', businessId).maybeSingle(),
        db.from('calendar_busy').select('id', { count: 'exact', head: true }).eq('business_id', businessId).gt('end', new Date().toISOString()),
    ])
    return {
        feedUrl: `${SITE_URL}/api/calendar/feed/${row.feed_token}.ics`,
        showNames: !!row.feed_show_names,
        importUrl: row.import_url ?? '',
        importStatus: row.import_status ?? null,
        importedAt: row.imported_at ?? null,
        upcomingBusy: count ?? 0,
        growth: effectivePlanType(biz?.plan_type) === 'GROWTH',
    }
}

async function done(): Promise<Result> {
    return { ok: true, settings: await loadCalendarSettings() }
}

export async function setFeedNamesAction(showNames: boolean): Promise<Result> {
    const businessId = await requireOwnBusinessId()
    await ensureRow(businessId)
    const { error } = await (createAdminClient() as any).from('business_calendars').update({ feed_show_names: !!showNames, updated_at: new Date().toISOString() }).eq('business_id', businessId)
    if (error) return { ok: false, error: 'Could not save. Please try again.' }
    return done()
}

/** A new feed link; the old one stops working. */
export async function resetFeedAction(): Promise<Result> {
    const businessId = await requireOwnBusinessId()
    await ensureRow(businessId)
    const { error } = await (createAdminClient() as any).from('business_calendars').update({ feed_token: newToken(), updated_at: new Date().toISOString() }).eq('business_id', businessId)
    if (error) return { ok: false, error: 'Could not reset the link. Please try again.' }
    return done()
}

/** Growth: connect (or, with an empty address, disconnect) a personal calendar. */
export async function saveImportUrlAction(rawUrl: string): Promise<Result> {
    const businessId = await requireOwnBusinessId()
    const db = createAdminClient() as any
    await ensureRow(businessId)
    const trimmed = (rawUrl ?? '').trim()
    if (trimmed) {
        const { data: biz } = await db.from('business_users').select('plan_type').eq('business_id', businessId).maybeSingle()
        if (effectivePlanType(biz?.plan_type) !== 'GROWTH') return { ok: false, error: 'Blocking times from your personal calendar is part of the Growth plan.' }
        if (!normalizeCalendarUrl(trimmed)) return { ok: false, error: 'Paste the calendar’s secret address. It starts with https:// or webcal://' }
    }
    const { error } = await db.from('business_calendars')
        .update({ import_url: trimmed ? normalizeCalendarUrl(trimmed) : null, import_status: null, imported_at: null, updated_at: new Date().toISOString() })
        .eq('business_id', businessId)
    if (error) return { ok: false, error: 'Could not save. Please try again.' }
    const res = await refreshBusyCalendar(db, businessId)
    if (!res.ok) return { ok: false, error: res.status.replace(/^error:/, '') }
    return done()
}

export async function refreshImportAction(): Promise<Result> {
    const businessId = await requireOwnBusinessId()
    const db = createAdminClient() as any
    const { data: biz } = await db.from('business_users').select('plan_type').eq('business_id', businessId).maybeSingle()
    if (effectivePlanType(biz?.plan_type) !== 'GROWTH') return { ok: false, error: 'Blocking times from your personal calendar is part of the Growth plan.' }
    const res = await refreshBusyCalendar(db, businessId)
    if (!res.ok) return { ok: false, error: res.status.replace(/^error:/, '') }
    return done()
}
