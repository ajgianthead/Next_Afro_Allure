'use server'

import { createAdminClient } from '@/app/utils/supabase/admin'
import { createBusinessUser } from '@/app/(auth)/actions'
import { bookingUrl } from '@/lib/bookingUrl'
import { EMPTY_ADDRESS } from '@/lib/businessAddress'
import { proViolations } from '@/features/builder/gating'
import { sanitizePage, type StoredPage } from '@/features/builder/page'
import { ensureRow, ownBusiness, publishPage, type Editing } from '@/features/builder/server/draft'
import { SECTION_LABELS, type SectionType } from '@/features/builder/types'
import { draftPayload, type ServiceDraft } from '@/features/welcomeSetup/serviceDrafts'
import { markDone, saveHours, saveLocation, saveServices, SETUP_FIELDS, type SetupContext, type Supabase } from '@/features/welcomeSetup/server/setupSteps'
import { GUEST_STEPS, stepProblem, type GuestSetup } from '../guestSite'

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Flags in business_users.tours_completed: made at /free-booking, and waiting to go live on the first dashboard visit. */
const FREE_SITE = 'free_site'
const FREE_SITE_PENDING = 'free_site_pending'

/** The setup as sent from the browser, checked for shape before anything reads it. */
function readSetup(raw: unknown): GuestSetup | null {
    if (!isObject(raw) || typeof raw.businessName !== 'string' || !isObject(raw.address) || !isObject(raw.schedule) || !Array.isArray(raw.services)) return null
    if (!Array.isArray(raw.schedule.week) || raw.services.some(d => !isObject(d) || !isObject(d.form))) return null
    return {
        businessName: raw.businessName,
        address: { ...EMPTY_ADDRESS, ...raw.address, no_address: !!raw.address.no_address },
        schedule: { id: '', name: String(raw.schedule.name ?? ''), week: raw.schedule.week, specificDates: {} },
        services: raw.services as ServiceDraft[],
    }
}

function setupProblem(setup: GuestSetup): string | null {
    try {
        for (const step of GUEST_STEPS) {
            const problem = stepProblem(step, setup)
            if (problem) return problem
        }
        return null
    } catch {
        return 'Some of your details could not be read. Please check them and try again.'
    }
}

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
    const setup = readSetup(input?.setup)
    if (!setup) return { ok: false, error: 'Some of your details could not be read. Please refresh and try again.' }
    const problem = setupProblem(setup)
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

async function saveGuestSite(supabase: Supabase, businessId: string, setup: GuestSetup, page: StoredPage, timezone: string): Promise<boolean> {
    const { data: business } = await supabase.from('business_users').select(SETUP_FIELDS).eq('business_id', businessId).single()
    if (!business) return false
    const ctx: SetupContext = { supabase, business, adminEmail: null }

    const location = await saveLocation(ctx, setup.address, timezone)
    if (!location.ok) return false

    // Signup made one schedule; their hours go into it, so Starter's one-schedule limit holds.
    const scheduleId = business.default_availability ?? crypto.randomUUID()
    const hours = await saveHours(ctx, [{ ...setup.schedule, id: scheduleId, name: setup.schedule.name.trim() || 'Regular hours' }], [])
    if (!hours.ok) return false

    // No photos before signup: uploads need an account.
    const services = setup.services.map(draftPayload).map(s => ({
        ...s,
        id: UUID.test(s.id) ? s.id : crypto.randomUUID(),
        availability: scheduleId,
        photo_url: null,
        imagePath: null,
    }))
    const saved = await saveServices(ctx, services, [])
    if (!saved.ok) return false

    const rowError = await ensureRow(supabase as unknown as Editing['supabase'], businessId)
    if (rowError) return false
    const { error } = await supabase.from('web_editors').update({ builder_draft: page } as any).eq('business_id', businessId)
    if (error) return false

    await markDone(supabase, businessId, ['welcome_website', FREE_SITE, FREE_SITE_PENDING])
    return true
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
