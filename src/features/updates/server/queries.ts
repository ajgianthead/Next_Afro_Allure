// Reads product updates. Server-only: the table is closed to the browser.

import { createAdminClient } from '@/app/utils/supabase/admin'
import { BUILT_IN_RELEASE, type Release } from '../releases'

const COLUMNS = 'id, title, intro, body, published_at'

export const toRelease = (r: any): Release => ({ id: r.id, title: r.title, intro: r.intro, body: r.body, publishedAt: r.published_at })

/** The table hasn't been created on this database yet. */
export const isMissingTable = (error: { code?: string } | null) => error?.code === 'PGRST205' || error?.code === '42P01'

/** The newest published update, or null when there's none (or it can't be read right now). */
export async function latestRelease(): Promise<Release | null> {
    try {
        const { data, error } = await createAdminClient().from('product_updates').select(COLUMNS)
            .not('published_at', 'is', null).order('published_at', { ascending: false }).limit(1).maybeSingle()
        if (isMissingTable(error)) return BUILT_IN_RELEASE
        if (error) throw new Error(error.message)
        return data ? toRelease(data) : null
    } catch (err: any) {
        console.error('latestRelease:', err?.message)
        return null
    }
}

/** For the admin list: drafts first, then newest to oldest. Null before the table exists. */
export async function allReleases(): Promise<Release[] | null> {
    const { data, error } = await createAdminClient().from('product_updates').select(COLUMNS)
        .order('published_at', { ascending: false, nullsFirst: true }).order('updated_at', { ascending: false })
    if (isMissingTable(error)) return null
    if (error) throw new Error(error.message)
    return (data ?? []).map(toRelease)
}

export async function releaseById(id: string): Promise<Release | null> {
    const { data, error } = await createAdminClient().from('product_updates').select(COLUMNS).eq('id', id).maybeSingle()
    if (isMissingTable(error)) return null
    if (error) throw new Error(error.message)
    return data ? toRelease(data) : null
}
