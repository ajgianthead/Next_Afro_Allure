// Expiring, reviving and deleting prospect sites, and the claim link. Takes a
// service-role client: shared by the admin actions and the claim-expiry task
// (no Next.js imports).

import type { SupabaseClient } from '@supabase/supabase-js'
import { expiryFrom, type ExpiryDays } from '../../claimExpiry/expiry'
import { claimPath, randomCode } from '../codes'

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

/** The prospect's claim link, making its secret on first use. */
export async function claimLink(db: SupabaseClient, id: string, origin: string): Promise<Result<string>> {
    const { data: p } = await db.from('prospect_sites').select('code, claim_token').eq('id', id).maybeSingle()
    if (!p) return { ok: false, error: 'Site not found.' }
    let token = p.claim_token as string | null
    if (!token) {
        token = randomCode(32)
        const { error } = await db.from('prospect_sites').update({ claim_token: token }).eq('id', id)
        if (error) return { ok: false, error: error.message }
    }
    return { ok: true, data: `${origin}${claimPath(p.code, token)}` }
}

/** Takes an unclaimed prospect down: preview and claim links stop working and its web address is freed. */
export async function hideProspect(db: SupabaseClient, id: string): Promise<Result> {
    const { data: p } = await db.from('prospect_sites').select('status, url_name').eq('id', id).maybeSingle()
    if (!p) return { ok: false, error: 'Site not found.' }
    if (p.status === 'claimed') return { ok: false, error: 'They already claimed it.' }
    if (p.status === 'expired') return { ok: true, data: undefined }
    const now = new Date().toISOString()
    const { error } = await db.from('prospect_sites').update({
        status: 'expired',
        expired_at: now,
        expired_state: { url_name: p.url_name },
        url_name: null,
        updated_at: now,
    }).eq('id', id).neq('status', 'claimed')
    return error ? { ok: false, error: error.message } : { ok: true, data: undefined }
}

/** Brings an expired prospect back with a new expiry, and its web address if it's still free. */
export async function reviveProspect(db: SupabaseClient, id: string, days: ExpiryDays): Promise<Result<{ urlName: string | null; wanted: string | null }>> {
    const { data: p } = await db.from('prospect_sites').select('status, sent_at, expired_state').eq('id', id).maybeSingle()
    if (!p) return { ok: false, error: 'Site not found.' }
    if (p.status !== 'expired') return { ok: false, error: 'This site isn\'t expired.' }
    const wanted = (p.expired_state as { url_name?: string | null } | null)?.url_name ?? null
    const urlName = wanted && !(await urlNameTaken(db, wanted)) ? wanted : null
    const { error } = await db.from('prospect_sites').update({
        status: p.sent_at ? 'sent' : 'draft',
        url_name: urlName,
        expired_at: null,
        expired_state: null,
        expires_at: expiryFrom(days),
        reminders_sent: 0,
        updated_at: new Date().toISOString(),
    }).eq('id', id)
    return error ? { ok: false, error: error.message } : { ok: true, data: { urlName, wanted } }
}

/** Deletes a prospect for good (never a claimed one: that's a real account now). */
export async function deleteProspect(db: SupabaseClient, id: string): Promise<Result> {
    const { error } = await db.from('prospect_sites').delete().eq('id', id).neq('status', 'claimed')
    return error ? { ok: false, error: error.message } : { ok: true, data: undefined }
}

/** A business or another active prospect has this web address (or a business used to). */
export async function urlNameTaken(db: SupabaseClient, urlName: string, exceptProspectId?: string): Promise<boolean> {
    const { data: biz } = await db.from('business_users').select('business_id').eq('url_name', urlName).limit(1)
    if (biz && biz.length) return true
    const { data: legacy } = await db.from('business_users').select('business_id').contains('legacy_url_names', [urlName]).limit(1)
    if (legacy && legacy.length) return true
    let q = db.from('prospect_sites').select('id').eq('url_name', urlName)
    if (exceptProspectId) q = q.neq('id', exceptProspectId)
    const { data: held } = await q.limit(1)
    return !!(held && held.length)
}
