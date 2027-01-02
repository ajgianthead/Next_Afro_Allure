'use server'

import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import type { ServiceStarts } from '../openings'
import { computeServiceStarts } from './compute'

type Result<T = {}> = ({ ok: true } & T) | { ok: false; error: string }

/**
 * Every open start time of the given services (null: all of them) over the
 * next `days` days, in the business's timezone: what the openings graphic is
 * built from. Same availability and busy-time rules as the booking page.
 */
export async function getOpenings(serviceIds: string[] | null, days: number): Promise<Result<{ services: ServiceStarts[]; timezone: string }>> {
    let businessId: string
    try { businessId = await requireOwnBusinessId() } catch { return { ok: false, error: 'Please sign in again.' } }
    const ids = Array.isArray(serviceIds) ? serviceIds.filter(x => typeof x === 'string').slice(0, 500) : null
    try {
        return { ok: true, ...(await computeServiceStarts(createAdminClient(), businessId, ids, Number(days) || 14)) }
    } catch (err: any) {
        console.error('getOpenings failed:', err?.message)
        return { ok: false, error: 'Could not work out your openings.' }
    }
}
