import 'server-only'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { adminUser } from '@/lib/auth/requireFounder'
import { effectivePlanType } from '@/lib/beta'
import { resolveTheme, toBookingTheme } from '@/features/siteBuilder/themes'
import { motionViolations, proViolations, stampMotion, type PlanType } from '../gating'
import { sanitizePage, type StoredPage } from '../page'
import { SECTION_LABELS, type SectionType, type SiteThemeProps } from '../types'

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

export const SIGNED_OUT = 'You are signed out. Please sign in again.'
const EMPTY_PUCK = JSON.stringify({ content: [], root: {}, zones: {} })

// builder_draft / builder_data / builder_published_at and the BUILDER type
// come from migration 20261102000000; the generated database types catch up
// after it runs in production, hence the loose casts on those columns.
export async function ownBusiness() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data } = await supabase
        .from('business_users')
        .select('business_id, url_name, plan_type, published_site')
        .eq('user_id', user.id)
        .single()
    return data ? { supabase, business: data, plan: effectivePlanType(data.plan_type) as PlanType } : null
}

export type Editing = NonNullable<Awaited<ReturnType<typeof ownBusiness>>>

/**
 * The business whose site is being edited: the signed-in owner's, or, with
 * `asBusinessId`, any business when the signed-in user is an admin building a
 * site for them (done-for-you setup). The admin writes with the service role,
 * since row-level security only lets owners write their own rows.
 */
export async function editingBusiness(asBusinessId?: string): Promise<Editing | null> {
    if (!asBusinessId) return ownBusiness()
    if (!(await adminUser())) return null
    const supabase = createAdminClient() as unknown as Editing['supabase']
    const { data } = await supabase
        .from('business_users')
        .select('business_id, url_name, plan_type, published_site')
        .eq('business_id', asBusinessId)
        .single()
    return data ? { supabase, business: data, plan: effectivePlanType(data.plan_type) as PlanType } : null
}

/**
 * Makes `page` the live site (type BUILDER) and keeps the draft in step; the
 * booking page takes the site's colors and fonts unless styled separately.
 * Starter businesses can't publish new Pro layouts or animations.
 */
export async function publishPage(own: Editing, page: StoredPage): Promise<Result<{ publishedAt: string }>> {
    const rowError = await ensureRow(own.supabase, own.business.business_id)
    if (rowError) return { ok: false, error: 'Could not publish. Please try again.' }

    const { data: row } = await own.supabase.from('web_editors').select('builder_data' as any).eq('business_id', own.business.business_id).maybeSingle()
    const live = (row as any)?.builder_data as StoredPage | null
    const blocked = proViolations(page.content as any, (live?.content ?? []) as any, own.plan)
    if (blocked.length) {
        const names = [...new Set(blocked.map(b => SECTION_LABELS[b.type as SectionType] ?? b.type))].join(', ')
        return { ok: false, error: `${names} uses a Growth layout or animation. Upgrade to Growth to publish it, or choose a Basic one.` }
    }

    // Site-wide motion Starter can't use is published switched off (it never plays for Starter anyway).
    const liveRoot = (live?.root?.props ?? null) as Partial<SiteThemeProps> | null
    let root = { ...(page.root.props as Partial<SiteThemeProps>) }
    for (const key of motionViolations(root, liveRoot, own.plan)) root = { ...root, [key]: key === 'intro' ? 'none' : false }
    root = stampMotion(root, liveRoot, own.plan)
    if (root.motionKept === undefined) delete root.motionKept
    page = { ...page, root: { props: root as Record<string, unknown> } }

    const theme = { ...root }
    const now = new Date().toISOString()
    const fields: Record<string, unknown> = {
        type: 'BUILDER',
        builder_data: page,
        builder_draft: page,
        builder_published_at: now,
    }
    if (theme.bookingMatchesSite !== false && theme.templateId) {
        fields.theme_data = toBookingTheme(resolveTheme(theme.templateId, theme.scheme, theme.customColors, theme.fontPairing))
    }
    const { error } = await own.supabase.from('web_editors').update(fields as any).eq('business_id', own.business.business_id)
    if (error) return { ok: false, error: 'Could not publish. Please try again.' }
    if (!own.business.published_site) {
        await own.supabase.from('business_users').update({ published_site: true }).eq('business_id', own.business.business_id)
    }
    revalidatePath(`/business/${own.business.url_name}`)
    revalidatePath(`/business/${own.business.url_name}/book`)
    revalidatePath('/dashboard/booking-site')
    return { ok: true, data: { publishedAt: now } }
}

export async function ensureRow(supabase: Editing['supabase'], businessId: string) {
    const { data } = await supabase.from('web_editors').select('id').eq('business_id', businessId).maybeSingle()
    if (data) return null
    const { error } = await supabase.from('web_editors').insert({ business_id: businessId, type: 'TEMPLATE', editor_data: EMPTY_PUCK, section_data: [] })
    return error?.message ?? null
}

/** Saves the draft (the owner's, or an admin's for `asBusinessId`). Drafts never show on the live site. Shared by the server action and the draft endpoint (used when the page closes). */
export async function saveDraft(raw: unknown, asBusinessId?: string): Promise<Result<{ savedAt: string }>> {
    const own = await editingBusiness(asBusinessId)
    if (!own) return { ok: false, error: SIGNED_OUT }
    const clean = sanitizePage(raw)
    if (!clean.ok) return clean
    const rowError = await ensureRow(own.supabase, own.business.business_id)
    if (rowError) {
        console.error('builder draft: could not create the editor row:', rowError)
        return { ok: false, error: 'Could not save. Please try again.' }
    }
    const { error } = await own.supabase.from('web_editors').update({ builder_draft: clean.page } as any).eq('business_id', own.business.business_id)
    if (error) {
        // e.g. the builder columns are missing because migration 20261102000000 hasn't run on this database.
        console.error('builder draft save failed:', error.code, error.message)
        return { ok: false, error: 'Could not save. Please try again.' }
    }
    return { ok: true, data: { savedAt: new Date().toISOString() } }
}
