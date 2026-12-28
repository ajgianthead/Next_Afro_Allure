'use server'

// Preview links the admin can send from the builder: for a site built before
// signup (the prospect's /preview/<code>) or for any business's website draft
// (/preview/b/<code>). Every action checks adminUser() itself.

import { Resend } from 'resend'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { adminUser } from '@/lib/auth/requireFounder'
import { appOrigin } from '@/lib/appOrigin'
import { ensureRow, type Editing } from '@/features/builder/server/draft'
import { previewPath, randomCode } from '@/features/prospects/codes'
import { sendProspectAction } from '@/features/prospects/server/actions'
import { logAdminAction } from './audit'
import SitePreviewEmail from '../../../../emails/site-preview'

const FROM = 'AfroAllure <noreply@reminder.afroallure.co>'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NOT_ALLOWED = { ok: false as const, error: 'Not allowed.' }

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

export type PreviewTarget = { kind: 'business' | 'prospect'; id: string }

const db = () => createAdminClient() as any

/** A business's draft preview path, making its code on first use. */
async function businessPreviewPath(businessId: string): Promise<Result<string>> {
    const rowError = await ensureRow(db() as Editing['supabase'], businessId)
    if (rowError) return { ok: false, error: 'Could not make the link.' }
    const { data: row } = await db().from('web_editors').select('preview_code').eq('business_id', businessId).maybeSingle()
    let code = row?.preview_code as string | null
    for (let attempt = 0; !code && attempt < 3; attempt++) {
        const next = randomCode(12)
        const { error } = await db().from('web_editors').update({ preview_code: next }).eq('business_id', businessId).is('preview_code', null)
        if (!error) {
            const { data: again } = await db().from('web_editors').select('preview_code').eq('business_id', businessId).maybeSingle()
            code = again?.preview_code ?? null
        }
    }
    return code ? { ok: true, data: `/preview/b/${code}` } : { ok: false, error: 'Could not make the link.' }
}

/** The preview link to share, plus the email to suggest. Save the draft before calling this. */
export async function previewLinkAction(target: PreviewTarget): Promise<Result<{ url: string; email: string | null; sent: boolean }>> {
    if (!(await adminUser())) return NOT_ALLOWED
    const origin = await appOrigin()
    if (target.kind === 'prospect') {
        const { data: p } = await db().from('prospect_sites').select('code, page, status, owner_email, sent_at').eq('id', target.id).maybeSingle()
        if (!p || (p.status !== 'draft' && p.status !== 'sent')) return { ok: false, error: 'This site can’t be previewed.' }
        if (!p.page) return { ok: false, error: 'Make a change first so the site is saved.' }
        return { ok: true, data: { url: `${origin}${previewPath(p.code)}`, email: p.owner_email, sent: !!p.sent_at } }
    }
    const { data: biz } = await db().from('business_users').select('email').eq('business_id', target.id).maybeSingle()
    if (!biz) return { ok: false, error: 'Business not found.' }
    const path = await businessPreviewPath(target.id)
    if (!path.ok) return path
    return { ok: true, data: { url: `${origin}${path.data}`, email: biz.email, sent: false } }
}

/**
 * Emails the preview. A site before signup goes out with its claim link (the
 * same email as Send to owner, so it needs how they agreed); a business gets
 * the preview of its draft, with an optional note.
 */
export async function emailPreviewAction(target: PreviewTarget, input: { email: string; note: string; consentNote: string }): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const email = String(input?.email ?? '').trim().toLowerCase()
    if (!EMAIL.test(email)) return { ok: false, error: 'Enter an email address.' }
    if (target.kind === 'prospect') return sendProspectAction(target.id, { email, consentNote: input.consentNote })

    const link = await previewLinkAction(target)
    if (!link.ok) return link
    const { data: biz } = await db().from('business_users').select('business_name').eq('business_id', target.id).maybeSingle()
    try {
        const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: FROM,
            to: email,
            replyTo: admin.email,
            subject: `A preview of your new ${biz?.business_name ?? ''} website`.replace(/\s+/g, ' '),
            react: SitePreviewEmail({ businessName: biz?.business_name ?? 'your business', previewUrl: link.data.url, note: input.note?.trim() || null }),
        })
        if (error) return { ok: false, error: `The email didn't send: ${error.message}` }
    } catch (err: any) {
        return { ok: false, error: `The email didn't send: ${err?.message ?? err}` }
    }
    await logAdminAction(admin.email, target.id, 'sent_site_preview', { to: email })
    return { ok: true, data: undefined }
}
