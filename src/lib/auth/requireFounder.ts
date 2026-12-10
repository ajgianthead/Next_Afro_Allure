import { createClient } from '@/app/utils/supabase/server'

/**
 * Emails allowed into /admin: ADMIN_EMAILS (comma-separated), set per Vercel
 * environment so Preview and local dev can have their own, falling back to
 * FOUNDER_EMAIL.
 */
export function adminEmails(): string[] {
    const raw = process.env.ADMIN_EMAILS || process.env.FOUNDER_EMAIL || ''
    return raw.split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
}

/**
 * Whether the signed-in user is an admin — the same rule as the /admin layout.
 * The layout only guards the page: admin server actions are public HTTP
 * endpoints, so each one must check this itself.
 */
export async function isFounder(): Promise<boolean> {
    return !!(await adminUser())
}

/** The signed-in admin's id and email, or null when the visitor isn't an admin. */
export async function adminUser(): Promise<{ id: string; email: string } | null> {
    const allowed = adminEmails()
    if (allowed.length === 0) return null
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email || !allowed.includes(user.email.toLowerCase())) return null
    return { id: user.id, email: user.email }
}

/** Which data the admin is looking at, for the badge in its header. Null on production. */
export function adminEnvironmentLabel(): string | null {
    if (process.env.VERCEL_ENV === 'production') return null
    if (process.env.VERCEL_ENV === 'preview') return 'Preview'
    return 'Local dev'
}
