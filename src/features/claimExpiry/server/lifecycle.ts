// Hiding, reviving and deleting unclaimed accounts the admin set up. Takes a
// service-role client, so the admin actions and the daily Trigger.dev task
// share it. No Next.js imports: the task runs outside the app.

import type { SupabaseClient } from '@supabase/supabase-js'
import { expiryFrom, hiddenUrlName, type ExpiryDays } from '../expiry'

/** Blocks sign-in for a hidden account (about 100 years). */
const BANNED = '876000h'

export interface HiddenState { url_name: string; published_site: boolean }

const unclaimed = (db: SupabaseClient, businessId: string) =>
    db.from('business_users')
        .select('business_id, user_id, url_name, published_site, claimed_at, claim_expired_at, claim_expired_state')
        .eq('business_id', businessId)
        .maybeSingle()

/**
 * Hides an unclaimed account: the site goes offline, the owner can't sign in
 * (so the old password link is dead), and its web address is freed. Kept for
 * revival until it is deleted.
 */
export async function hideAccount(db: SupabaseClient, businessId: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const { data: biz } = await unclaimed(db, businessId)
    if (!biz) return { ok: false, error: 'Business not found.' }
    if (biz.claimed_at) return { ok: false, error: 'They already claimed it.' }
    if (biz.claim_expired_at) return { ok: true }

    const state: HiddenState = { url_name: biz.url_name, published_site: !!biz.published_site }
    const { error } = await db.from('business_users').update({
        url_name: hiddenUrlName(businessId),
        published_site: false,
        claim_expired_at: new Date().toISOString(),
        claim_expired_state: state,
    }).eq('business_id', businessId).is('claimed_at', null)
    if (error) return { ok: false, error: error.message }
    const { error: banError } = await db.auth.admin.updateUserById(biz.user_id, { ban_duration: BANNED })
    if (banError) console.error('claim expiry: could not block sign-in for', businessId, banError.message)
    return { ok: true }
}

/**
 * Brings a hidden account back with a new expiry: its web address (if nobody
 * took it meanwhile), its site and sign-in. Returns the web address it got.
 */
export async function reviveAccount(db: SupabaseClient, businessId: string, days: ExpiryDays): Promise<{ ok: true; urlName: string; gotOldName: boolean } | { ok: false; error: string }> {
    const { data: biz } = await unclaimed(db, businessId)
    if (!biz) return { ok: false, error: 'Business not found.' }
    if (!biz.claim_expired_at) return { ok: false, error: 'This account isn\'t expired.' }

    const state = (biz.claim_expired_state ?? null) as HiddenState | null
    let urlName = biz.url_name as string
    let gotOldName = false
    if (state?.url_name) {
        const { data: taken } = await db.from('business_users').select('business_id').eq('url_name', state.url_name).maybeSingle()
        if (!taken) { urlName = state.url_name; gotOldName = true }
    }
    const { error } = await db.from('business_users').update({
        url_name: urlName,
        published_site: gotOldName && !!state?.published_site,
        claim_expired_at: null,
        claim_expired_state: null,
        claim_expires_at: expiryFrom(days),
        claim_reminders_sent: 0,
    }).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    await db.auth.admin.updateUserById(biz.user_id, { ban_duration: 'none' })
    return { ok: true, urlName, gotOldName }
}

/**
 * Deletes an unclaimed account for good (its login, and through it the
 * business and everything under it). Refuses claimed accounts and any with
 * appointments, which are real bookings.
 */
export async function deleteUnclaimedAccount(db: SupabaseClient, businessId: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const { data: biz } = await db.from('business_users').select('user_id, claimed_at, account_source').eq('business_id', businessId).maybeSingle()
    if (!biz) return { ok: true }
    if (biz.claimed_at || biz.account_source !== 'admin') return { ok: false, error: 'Only unclaimed accounts you set up can be deleted here.' }
    const { count } = await db.from('appointments').select('id', { count: 'exact', head: true }).eq('business', businessId)
    if ((count ?? 0) > 0) return { ok: false, error: 'It has appointments, so it wasn\'t deleted.' }
    const { error } = await db.auth.admin.deleteUser(biz.user_id)
    return error ? { ok: false, error: error.message } : { ok: true }
}

/** A password link for the owner of an admin-made account (works once, for 24 hours). */
export async function setPasswordLink(db: SupabaseClient, email: string, origin: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
    const { data, error } = await db.auth.admin.generateLink({ type: 'recovery', email })
    const hashed = data?.properties?.hashed_token
    if (error || !hashed) return { ok: false, error: error?.message ?? 'Could not make the password link.' }
    return { ok: true, url: `${origin}/auth/confirm?token_hash=${encodeURIComponent(hashed)}&type=recovery&next=/set-password` }
}
