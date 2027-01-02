'use server'

// Writing product updates at /admin/updates. Server actions are public
// endpoints, so every one checks adminUser() itself.

import { createAdminClient } from '@/app/utils/supabase/admin'
import { adminUser } from '@/lib/auth/requireFounder'
import { updateProblem, type UpdateInput } from '../releases'
import { isMissingTable, latestRelease, releaseById } from './queries'

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

const NOT_ALLOWED = { ok: false as const, error: 'Not allowed.' }
const GONE = { ok: false as const, error: 'That update no longer exists.' }

const failed = (error: { code?: string; message: string }) => ({
    ok: false as const,
    error: isMissingTable(error) ? 'The database needs the product_updates migration first.' : `Could not save: ${error.message}`,
})

/** Saves the text. Without an id it makes a new draft; a published update changes right away. */
export async function saveUpdateAction(id: string | null, input: UpdateInput): Promise<Result<{ id: string }>> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const fields = { title: String(input.title ?? '').trim(), intro: String(input.intro ?? '').trim(), body: String(input.body ?? '').trim() }
    const existing = id ? await releaseById(id) : null
    if (id && !existing) return GONE
    const problem = updateProblem(fields, !!existing?.publishedAt)
    if (problem) return { ok: false, error: problem }

    const row = { ...fields, updated_by: admin.email, updated_at: new Date().toISOString() }
    const table = createAdminClient().from('product_updates')
    const { data, error } = await (id ? table.update(row).eq('id', id) : table.insert(row)).select('id').single()
    if (error) return failed(error)
    return { ok: true, data: { id: data.id } }
}

/** Shows it to every business the next time they open their dashboard. */
export async function publishUpdateAction(id: string): Promise<Result> {
    if (!(await adminUser())) return NOT_ALLOWED
    const release = await releaseById(id)
    if (!release) return GONE
    if (release.publishedAt) return { ok: true, data: undefined }
    const problem = updateProblem(release, true)
    if (problem) return { ok: false, error: problem }
    const { error } = await createAdminClient().from('product_updates')
        .update({ published_at: new Date().toISOString() }).eq('id', id).is('published_at', null)
    if (error) return failed(error)
    return { ok: true, data: undefined }
}

/** Takes it down and makes it a draft again. */
export async function unpublishUpdateAction(id: string): Promise<Result> {
    if (!(await adminUser())) return NOT_ALLOWED
    const db = createAdminClient()
    const { error } = await db.from('product_updates').update({ published_at: null }).eq('id', id)
    if (error) return failed(error)
    // The update before it is the newest again. Whoever saw this one saw (or
    // joined after) that one too, so don't show it to them a second time.
    const previous = await latestRelease()
    if (previous) {
        const { error: seenError } = await db.from('business_users').update({ last_update_seen: previous.id }).eq('last_update_seen', id)
        if (seenError) console.error('unpublishUpdateAction:', seenError.message)
    }
    return { ok: true, data: undefined }
}

/** Deletes a draft. Published updates have to be taken down first. */
export async function deleteUpdateAction(id: string): Promise<Result> {
    if (!(await adminUser())) return NOT_ALLOWED
    const { data, error } = await createAdminClient().from('product_updates').delete().eq('id', id).is('published_at', null).select('id')
    if (error) return failed(error)
    if (!data?.length) return { ok: false, error: 'Take it down before deleting it.' }
    return { ok: true, data: undefined }
}
