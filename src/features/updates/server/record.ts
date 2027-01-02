// Saves that an owner agreed to the current terms. Server-only helper (not a
// server action): callers have already checked who the owner is.

import { createAdminClient } from '@/app/utils/supabase/admin'
import { hasColumn } from '@/lib/db/columns'
import { TERMS_VERSION } from '../terms'
import { latestRelease } from './queries'

/**
 * Records the agreement (who, which version, when, from where). `newAccount`
 * also marks the newest "What's new" as seen: nothing is new to them.
 * Returns false when it couldn't be saved.
 */
export async function recordTermsAgreement(input: { businessId: string; userId: string; ip: string | null; newAccount?: boolean }): Promise<boolean> {
    try {
        if (!(await hasColumn('business_users', 'terms_version'))) return false
        const db = createAdminClient()
        // The record first: the account only counts as agreed when it's kept.
        const { error: recordError } = await db.from('terms_acceptances' as any).upsert(
            { business_id: input.businessId, user_id: input.userId, version: TERMS_VERSION, ip_address: input.ip },
            { onConflict: 'business_id,version', ignoreDuplicates: true },
        )
        if (recordError) throw new Error(recordError.message)
        const newest = input.newAccount ? await latestRelease() : null
        const { error } = await db.from('business_users').update({
            terms_version: TERMS_VERSION,
            ...(newest ? { last_update_seen: newest.id } : {}),
        }).eq('business_id', input.businessId)
        if (error) throw new Error(error.message)
        return true
    } catch (err: any) {
        console.error('recordTermsAgreement failed:', err?.message)
        return false
    }
}
