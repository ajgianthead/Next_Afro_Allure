import { createAdminClient } from '@/app/utils/supabase/admin'
import { isUntouchedExampleService } from '@/features/welcomeSetup/progress'
import { adminHistory } from './audit'

// Reads for the admin pages. Callers are admin pages, already gated by the
// /admin layout; these use the service role.

export interface AdminBusinessRow {
    business_id: string
    business_name: string | null
    email: string | null
    url_name: string | null
    created_at: string | null
    plan_type: string | null
    subscription_status: string | null
    complimentary_until: string | null
    account_source: string | null
    invited_at: string | null
    claimed_at: string | null
    completed_stripe_onboarding: boolean | null
    published_site: boolean | null
    claim_expires_at: string | null
    claim_expired_at: string | null
    /** From the login (auth.users); null = never signed in. */
    last_sign_in_at: string | null
}

const ROW_FIELDS = 'business_id, business_name, email, url_name, created_at, plan_type, subscription_status, complimentary_until, account_source, invited_at, claimed_at, completed_stripe_onboarding, published_site, claim_expires_at, claim_expired_at'

export async function listBusinesses(): Promise<AdminBusinessRow[]> {
    const { data } = await createAdminClient()
        .from('business_users')
        .select(`${ROW_FIELDS}, user_id`)
        .order('created_at', { ascending: false })
    const signIns = await lastSignIns()
    return ((data ?? []) as any[]).map(({ user_id, ...b }) => ({ ...b, last_sign_in_at: signIns.get(user_id) ?? null }))
}

/** Every login's last sign-in, by user id (auth.users, read a page at a time). */
export async function lastSignIns(): Promise<Map<string, string>> {
    const out = new Map<string, string>()
    const db = createAdminClient()
    for (let page = 1; page <= 50; page++) {
        const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
        if (error) { console.error('admin: listing sign-ins failed:', error.message); break }
        for (const u of data.users) if (u.last_sign_in_at) out.set(u.id, u.last_sign_in_at)
        if (data.users.length < 1000) break
    }
    return out
}

export interface CreatorRow extends AdminBusinessRow {
    lifetime_granted_at: string | null
    lifetime_reason: string | null
    volume30dCents: number
}

export async function listCreators(): Promise<CreatorRow[]> {
    const db = createAdminClient()
    const { data } = await db
        .from('business_users')
        .select(`${ROW_FIELDS}, lifetime_granted_at, lifetime_reason`)
        .eq('subscription_status', 'lifetime')
        .order('lifetime_granted_at', { ascending: false })
    const rows = (data ?? []) as any[]
    const volumes = await bookingVolume30d(rows.map(r => r.business_id))
    return rows.map(r => ({ ...r, volume30dCents: volumes.get(r.business_id) ?? 0 }))
}

async function bookingVolume30d(businessIds: string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>()
    if (businessIds.length === 0) return out
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString()
    const { data } = await createAdminClient()
        .from('appointments')
        .select('business, paid_amount')
        .in('business', businessIds)
        .eq('status', 'COMPLETED')
        .gte('start', since)
    for (const a of (data ?? []) as any[]) out.set(a.business, (out.get(a.business) ?? 0) + (Number(a.paid_amount) || 0))
    return out
}

export async function getBusinessDetail(businessId: string) {
    const db = createAdminClient()
    const { data: biz } = await db
        .from('business_users')
        .select(`${ROW_FIELDS}, user_id, stripe_acc_id, stripe_customer_id, tos_accepted_at, consent_note, invite_count, lifetime_granted_at, lifetime_reason, admin_notes, account_settings, sms_enabled, tours_completed`)
        .eq('business_id', businessId)
        .maybeSingle() as any
    if (!biz) return null

    const since = new Date(Date.now() - 30 * 86_400_000).toISOString()
    const [{ data: user }, services, upcoming, completed, history, editor] = await Promise.all([
        biz.user_id ? db.auth.admin.getUserById(biz.user_id) : Promise.resolve({ data: { user: null } } as any),
        db.from('services').select('id, name, description, categories').eq('business', businessId),
        db.from('appointments').select('id', { count: 'exact', head: true }).eq('business', businessId).in('status', ['CONFIRMED', 'PENDING']).gte('start', new Date().toISOString()),
        db.from('appointments').select('paid_amount').eq('business', businessId).eq('status', 'COMPLETED').gte('start', since),
        adminHistory(businessId),
        db.from('web_editors').select('builder_draft, builder_data, builder_published_at').eq('business_id', businessId).maybeSingle() as any,
    ])
    const ed = (editor as any)?.data
    const website = {
        hasDraft: !!ed?.builder_draft,
        publishedAt: (ed?.builder_published_at as string | null) ?? null,
        // A draft that differs from what's live: changes not published yet.
        unpublishedChanges: !!ed?.builder_draft && JSON.stringify(ed.builder_draft) !== JSON.stringify(ed.builder_data ?? null),
    }

    // Sign-up's placeholder service doesn't count as setting up services.
    const realServices = (services.data ?? []).filter((s: any) => !isUntouchedExampleService(s))
    return {
        biz,
        lastSignInAt: (user as any)?.user?.last_sign_in_at as string | null ?? null,
        serviceCount: realServices.length,
        upcomingCount: upcoming.count ?? 0,
        completed30d: (completed.data ?? []).length,
        volume30dCents: (completed.data ?? []).reduce((s: number, a: any) => s + (Number(a.paid_amount) || 0), 0),
        history,
        website,
    }
}

export type BusinessDetail = NonNullable<Awaited<ReturnType<typeof getBusinessDetail>>>
