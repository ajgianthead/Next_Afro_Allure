'use server'

import { createAdminClient } from '@/app/utils/supabase/admin'
import { adminUser } from '@/lib/auth/requireFounder'

const PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f-]{36}\.(jpg|png|webp|gif|mp4|mov|webm)$/

/**
 * A one-time signed upload into a business's site-media folder, for an admin
 * building that business's website. Storage only accepts owners' own uploads,
 * so this is how the admin's photos get in.
 */
export async function createAdminSiteUploadAction(businessId: string, path: string): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
    if (!(await adminUser())) return { ok: false, error: 'Not allowed.' }
    if (!PATH.test(path) || !path.startsWith(`${businessId}/`)) return { ok: false, error: 'Upload failed. Please try again.' }
    const { data, error } = await createAdminClient().storage.from('site-media').createSignedUploadUrl(path)
    if (error || !data?.token) return { ok: false, error: 'Upload failed. Please try again.' }
    return { ok: true, token: data.token }
}
