'use server'

import { createAdminClient } from '@/app/utils/supabase/admin'
import { createBusinessUser } from '@/app/(auth)/actions'
import { bookingUrl } from '@/lib/bookingUrl'
import { proViolations } from '@/features/builder/gating'
import { sanitizePage, type StoredPage } from '@/features/builder/page'
import { ownBusiness, publishPage } from '@/features/builder/server/draft'
import { SECTION_LABELS, type SectionType } from '@/features/builder/types'
import type { Supabase } from '@/features/welcomeSetup/server/setupSteps'
import { guestSetupProblem, parseGuestSetup } from '../guestSite'
import { FREE_SITE_PENDING, saveGuestSite } from './saveGuestSite'

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }


/** A Starter account can't publish Growth layouts or animations; say which sections to change before making the account. */
function starterProblem(page: StoredPage): string | null {
    const blocked = proViolations(page.content as any, [], 'STARTER')
    if (!blocked.length) return null
    const names = [...new Set(blocked.map(b => SECTION_LABELS[b.type as SectionType] ?? b.type))].join(', ')
    return `${names} uses a Growth layout or animation. Choose a Basic one to publish it free.`
}

export interface FreeSiteSignup {
    email: string
    password: string
    marketingOptIn: boolean
    turnstileToken: string | null
    timezone: string
    setup: unknown
    page: unknown
}

/**
 * Creates the account for a site built at /free-booking and saves what the
 * visitor set up: location, hours, services and the site itself (as a draft).
 * The site goes live on their first dashboard visit (publishFreeSiteAction),
 * so it only publishes once they can sign in, after confirming their email
 * when Supabase asks for that. The welcome steps they've done are marked
 * finished, so onboarding picks up at booking policies.
 */
export async function createFreeSiteAccountAction(input: FreeSiteSignup): Promise<Result<{ needsEmailConfirmation: boolean; complete: boolean }>> {
    const setup = parseGuestSetup(input?.setup)
    if (!setup) return { ok: false, error: 'Some of your details could not be read. Please refresh and try again.' }
    const problem = guestSetupProblem(setup)
    if (problem) return { ok: false, error: problem }
    const clean = sanitizePage(input.page)
    if (!clean.ok) return clean
    const blocked = starterProblem(clean.page)
    if (blocked) return { ok: false, error: blocked }

    // Same checks as the signup page (bot check, rate limit, terms are agreed in the form).
    const account = await createBusinessUser(String(input.email ?? ''), setup.businessName.trim(), String(input.password ?? ''), !!input.marketingOptIn, input.turnstileToken ?? null)
    if (!account.ok) return account
    const businessId = account.data.id as string

    // Service role: right after signup there may be no session yet (email confirmation).
    const supabase = createAdminClient() as unknown as Supabase
    const complete = await saveGuestSite(supabase, businessId, setup, clean.page, input.timezone).catch(error => {
        console.error('Free site: saving the setup failed for', businessId, error)
        return false
    })
    return { ok: true, data: { needsEmailConfirmation: account.data.needsEmailConfirmation, complete } }
}

/**
 * Publishes the site a business built at /free-booking, the first time they
 * reach the dashboard. Already live (or never made there): just returns the link.
 */
export async function publishFreeSiteAction(): Promise<Result<{ url: string }>> {
    const own = await ownBusiness()
    if (!own) return { ok: false, error: 'You are signed out. Please sign in again.' }
    const businessId = own.business.business_id
    const url = bookingUrl(own.business.url_name)

    const { data: row } = await own.supabase.from('business_users').select('tours_completed').eq('business_id', businessId).single()
    const flags = (row?.tours_completed as Record<string, boolean> | null) ?? {}
    if (!flags[FREE_SITE_PENDING]) return { ok: true, data: { url } }

    const { data: editor } = await own.supabase.from('web_editors').select('builder_draft' as any).eq('business_id', businessId).maybeSingle()
    const clean = sanitizePage((editor as any)?.builder_draft)
    if (!clean.ok) return { ok: false, error: 'Your site could not be read. Open Website to publish it.' }
    const published = await publishPage(own, clean.page)
    if (!published.ok) return published

    await own.supabase.from('business_users').update({ tours_completed: { ...flags, [FREE_SITE_PENDING]: false } }).eq('business_id', businessId)
    return { ok: true, data: { url } }
}
