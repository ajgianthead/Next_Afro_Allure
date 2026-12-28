import 'server-only'

import { timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/app/utils/supabase/admin'
import type { Prospect } from '../model'

// Reads for prospect sites, with the service role (the table has no policies).
// Admin pages are gated by the /admin layout; the public preview and claim
// pages only see a prospect through its code (and the claim page its token).

const db = () => createAdminClient() as any

export async function listProspects(): Promise<Prospect[]> {
    const { data } = await db().from('prospect_sites').select('*').order('created_at', { ascending: false })
    return (data ?? []) as Prospect[]
}

export async function getProspect(id: string): Promise<Prospect | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null
    const { data } = await db().from('prospect_sites').select('*').eq('id', id).maybeSingle()
    return data as Prospect | null
}

/** A prospect the public preview can show: active, with a page. */
export async function previewableProspect(code: string): Promise<Prospect | null> {
    if (!/^[a-z0-9]{6,40}$/.test(code)) return null
    const { data } = await db().from('prospect_sites').select('*').eq('code', code).maybeSingle()
    const p = data as Prospect | null
    if (!p || (p.status !== 'draft' && p.status !== 'sent') || !p.page) return null
    return p
}

const tokenMatches = (a: string | null, b: string) =>
    !!a && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** The prospect behind a claim link, when the link is valid and the site can still be claimed. */
export async function claimableProspect(code: string, token: string): Promise<Prospect | null> {
    if (!/^[a-z0-9]{6,40}$/.test(code)) return null
    const { data } = await db().from('prospect_sites').select('*').eq('code', code).maybeSingle()
    const p = data as Prospect | null
    if (!p || p.status !== 'sent' || !tokenMatches(p.claim_token, token) || !p.owner_email || !p.page) return null
    if (p.expires_at && new Date(p.expires_at).getTime() <= Date.now()) return null
    return p
}
