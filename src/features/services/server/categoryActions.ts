'use server'

// Service categories (Braids, Locs, Kids…): the business's own list, managed
// like add-ons. Each service sits in one; booking pages and websites group by them.

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { requireOwnBusinessId } from '@/lib/auth/requireBusinessOwner'

export interface ServiceCategory { id: string; name: string; position: number }
type Result<T = {}> = ({ ok: true } & T) | { ok: false; error: string }

const clean = (name: string) => String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 60)

async function own(): Promise<string | null> {
    try { return await requireOwnBusinessId() } catch { return null }
}

export async function listCategoriesAction(): Promise<Result<{ categories: ServiceCategory[] }>> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const { data, error } = await createAdminClient().from('service_categories').select('id, name, position').eq('business_id', businessId).order('position')
    if (error) return { ok: false, error: error.message }
    return { ok: true, categories: data ?? [] }
}

export async function createCategoryAction(name: string): Promise<Result<{ category: ServiceCategory }>> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const n = clean(name)
    if (!n) return { ok: false, error: 'Give the category a name.' }
    const db = createAdminClient()
    const { data: existing } = await db.from('service_categories').select('id, name, position').eq('business_id', businessId)
    if ((existing ?? []).some(c => c.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: 'You already have that category.' }
    if ((existing ?? []).length >= 30) return { ok: false, error: 'You can have up to 30 categories.' }
    const position = Math.max(-1, ...(existing ?? []).map(c => c.position)) + 1
    const { data, error } = await db.from('service_categories').insert({ business_id: businessId, name: n, position }).select('id, name, position').single()
    if (error || !data) return { ok: false, error: error?.message ?? 'Could not add the category.' }
    revalidatePath('/dashboard/services')
    return { ok: true, category: data }
}

export async function renameCategoryAction(id: string, name: string): Promise<Result> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const n = clean(name)
    if (!n) return { ok: false, error: 'Give the category a name.' }
    const { error } = await createAdminClient().from('service_categories').update({ name: n }).eq('id', id).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/dashboard/services')
    return { ok: true }
}

/** Deleting a category leaves its services uncategorized. */
export async function deleteCategoryAction(id: string): Promise<Result> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const { error } = await createAdminClient().from('service_categories').delete().eq('id', id).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/dashboard/services')
    return { ok: true }
}

/** New order: the ids in the order they should show. */
export async function reorderCategoriesAction(ids: string[]): Promise<Result> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const db = createAdminClient()
    for (let i = 0; i < ids.length; i++) {
        await db.from('service_categories').update({ position: i }).eq('id', ids[i]).eq('business_id', businessId)
    }
    revalidatePath('/dashboard/services')
    return { ok: true }
}

/**
 * "Turn my keywords into categories": a category for each keyword used on a
 * service, and each uncategorized service goes in its first keyword's category.
 */
export async function categoriesFromKeywordsAction(): Promise<Result<{ created: number }>> {
    const businessId = await own()
    if (!businessId) return { ok: false, error: 'Please sign in again.' }
    const db = createAdminClient()
    const [{ data: services }, { data: existing }] = await Promise.all([
        db.from('services').select('id, categories, category_id').eq('business', businessId),
        db.from('service_categories').select('id, name, position').eq('business_id', businessId),
    ])
    const byName = new Map((existing ?? []).map(c => [c.name.toLowerCase(), c.id]))
    let position = Math.max(-1, ...(existing ?? []).map(c => c.position)) + 1
    let created = 0
    for (const s of services ?? []) {
        const first = clean((s.categories ?? [])[0] ?? '')
        for (const k of (s.categories ?? []).map(clean).filter(Boolean)) {
            if (byName.has(k.toLowerCase()) || byName.size >= 30) continue
            const { data } = await db.from('service_categories').insert({ business_id: businessId, name: k, position: position++ }).select('id').single()
            if (data) { byName.set(k.toLowerCase(), data.id); created++ }
        }
        if (!s.category_id && first && byName.has(first.toLowerCase())) {
            await db.from('services').update({ category_id: byName.get(first.toLowerCase()) }).eq('id', s.id).eq('business', businessId)
        }
    }
    revalidatePath('/dashboard/services')
    return { ok: true, created }
}
