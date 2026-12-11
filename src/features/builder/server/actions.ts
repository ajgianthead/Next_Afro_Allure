'use server'

import { sanitizePage } from '../page'
import { ownBusiness, publishPage, saveDraft, SIGNED_OUT, type Result } from './draft'

/** Saves what the business is editing (or, for an admin, `asBusinessId`'s draft). Drafts never show on the live site. */
export async function saveBuilderDraftAction(raw: unknown, asBusinessId?: string): Promise<Result<{ savedAt: string }>> {
    return saveDraft(raw, typeof asBusinessId === 'string' ? asBusinessId : undefined)
}

/** Publishes the signed-in owner's page: it becomes the live site. */
export async function publishBuilderPageAction(raw: unknown): Promise<Result<{ publishedAt: string }>> {
    const own = await ownBusiness()
    if (!own) return { ok: false, error: SIGNED_OUT }
    const clean = sanitizePage(raw)
    if (!clean.ok) return clean
    return publishPage(own, clean.page)
}
