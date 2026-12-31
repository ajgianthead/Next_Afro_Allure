'use server'

// Deals at /dashboard/deals: the signed-in business's own list.

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'
import { getEffectivePlanType } from '@/lib/businessPlan'
import { dealFromRow, dealProblem, dealToRow, type Deal } from '../deals'

type Result<T = {}> = ({ ok: true } & T) | { ok: false; error: string }

async function own(): Promise<string | null> {
    try { return await requireOwnBusinessId() } catch { return null }
}

function refresh() {
    revalidatePath('/dashboard/deals')
}

/** Creates (no id) or updates a deal. */
export async function saveDealAction(draft: Partial<Deal> & Record<string, unknown>): Promise<Result<{ deal: Deal }>> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const db = createAdminClient()
    const growth = (await getEffectivePlanType(db, businessId)) === 'GROWTH'
    const deal = dealFromRow(draft)
    const problem = dealProblem(deal, growth)
    if (problem) return { ok: false, error: problem }

    // Targets must be this business's own services and categories.
    const t = deal.target
    const serviceIds = t.type === 'services' ? t.serviceIds : t.type === 'options' ? [t.serviceId] : []
    if (serviceIds.length) {
        const { data } = await db.from('services').select('id').eq('business', businessId).in('id', serviceIds)
        if ((data ?? []).length !== new Set(serviceIds).size) return { ok: false, error: 'Pick services from your own list.' }
    }
    if (t.type === 'category') {
        const { data } = await db.from('service_categories').select('id').eq('business_id', businessId).in('id', t.categoryIds)
        if ((data ?? []).length !== new Set(t.categoryIds).size) return { ok: false, error: 'Pick categories from your own list.' }
    }

    const row = { ...dealToRow(deal), business_id: businessId }
    const query = deal.id && /^[0-9a-f-]{36}$/i.test(deal.id)
        ? db.from('deals').update(row).eq('id', deal.id).eq('business_id', businessId)
        : db.from('deals').insert(row)
    const { data, error } = await query.select('*').single()
    if (error || !data) {
        if (error?.code === '23505') return { ok: false, error: 'Another deal already uses that code.' }
        return { ok: false, error: error?.message ?? 'Could not save the deal.' }
    }
    refresh()
    return { ok: true, deal: dealFromRow(data) }
}

export async function setDealActiveAction(id: string, active: boolean): Promise<Result> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const db = createAdminClient()
    if (active) {
        const { data } = await db.from('deals').select('*').eq('id', id).eq('business_id', businessId).maybeSingle()
        if (!data) return { ok: false, error: 'Deal not found.' }
        const growth = (await getEffectivePlanType(db, businessId)) === 'GROWTH'
        const problem = dealProblem(dealFromRow(data), growth)
        if (problem) return { ok: false, error: problem }
    }
    const { error } = await db.from('deals').update({ active }).eq('id', id).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    refresh()
    return { ok: true }
}

export async function deleteDealAction(id: string): Promise<Result> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const { error } = await createAdminClient().from('deals').delete().eq('id', id).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    refresh()
    return { ok: true }
}
