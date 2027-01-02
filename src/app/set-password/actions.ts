'use server'

import { headers } from 'next/headers'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { recordTermsAgreement } from '@/features/updates/server/record'

/** Whether the signed-in owner still has to accept the terms (accounts the admin set up for them). */
export async function getClaimState(): Promise<{ needsTerms: boolean }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { needsTerms: false }
    const { data } = await createAdminClient()
        .from('business_users')
        .select('tos_accepted_at')
        .eq('user_id', user.id)
        .maybeSingle()
    return { needsTerms: !!data && !data.tos_accepted_at }
}

/**
 * After the owner sets their password: records that they accepted the terms
 * and, for an account set up for them, that they've claimed it.
 */
export async function completeClaim(acceptedTerms: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { ok: false, error: 'Your link has expired. Use "Forgot password?" on the sign-in page to get a new one.' }

    const db = createAdminClient()
    const { data: biz } = await db
        .from('business_users')
        .select('business_id, tos_accepted_at, account_source, claimed_at')
        .eq('user_id', user.id)
        .maybeSingle() as any
    if (!biz) return { ok: true }
    if (!biz.tos_accepted_at && !acceptedTerms) return { ok: false, error: 'Please accept the Terms of Service and Privacy Policy to continue.' }

    const now = new Date().toISOString()
    const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
    const update: Record<string, unknown> = {}
    if (!biz.tos_accepted_at) Object.assign(update, { tos_accepted_at: now, tos_ip_address: ip })
    if (biz.account_source === 'admin' && !biz.claimed_at) Object.assign(update, { claimed_at: now, claim_expires_at: null })
    if (Object.keys(update).length > 0) {
        const { error } = await db.from('business_users').update(update as any).eq('business_id', biz.business_id)
        if (error) return { ok: false, error: error.message }
    }
    // They just accepted the current terms here (an owner who accepted earlier ones is asked in the dashboard).
    if (!biz.tos_accepted_at) await recordTermsAgreement({ businessId: biz.business_id, userId: user.id, ip, newAccount: true })
    if (user.user_metadata?.needs_password_setup) {
        await db.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, needs_password_setup: false } })
    }
    return { ok: true }
}
