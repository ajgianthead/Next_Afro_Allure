'use server'

import { headers } from 'next/headers'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { TERMS_VERSION } from '../terms'
import { BUILT_IN_RELEASE } from '../releases'
import { releaseById } from './queries'
import { recordTermsAgreement } from './record'

async function ownBusiness() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data } = await supabase.from('business_users').select('business_id, tos_accepted_at').eq('user_id', user.id).maybeSingle()
    return data ? { userId: user.id, businessId: data.business_id, tosAcceptedAt: data.tos_accepted_at } : null
}

/** The owner ticked the box and pressed Agree. `version` is the one they were shown. */
export async function agreeToTermsAction(version: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const own = await ownBusiness()
    if (!own) return { ok: false, error: 'Please sign in again.' }
    if (version !== TERMS_VERSION) return { ok: false, error: 'The terms were updated again. Refresh the page to see them.' }
    const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
    if (!(await recordTermsAgreement({ businessId: own.businessId, userId: own.userId, ip }))) {
        return { ok: false, error: 'We couldn’t save that. Please try again.' }
    }
    // Accounts that never had a first acceptance on file get one; the original date is never replaced.
    if (!own.tosAcceptedAt) {
        await createAdminClient().from('business_users')
            .update({ tos_accepted_at: new Date().toISOString(), tos_ip_address: ip })
            .eq('business_id', own.businessId).is('tos_accepted_at', null)
    }
    return { ok: true }
}

/** Remembers that they've been shown this update, so it appears once. */
export async function markUpdateSeenAction(releaseId: string): Promise<void> {
    const own = await ownBusiness()
    if (!own) return
    if (releaseId !== BUILT_IN_RELEASE.id && !(await releaseById(releaseId).catch(() => null))?.publishedAt) return
    const { error } = await createAdminClient().from('business_users')
        .update({ last_update_seen: releaseId }).eq('business_id', own.businessId)
    if (error) console.error('markUpdateSeenAction:', error.message)
}
