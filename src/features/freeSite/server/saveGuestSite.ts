import 'server-only'

import { draftPayload } from '@/features/welcomeSetup/serviceDrafts'
import { markDone, saveHours, saveLocation, saveServices, SETUP_FIELDS, type SetupContext, type Supabase } from '@/features/welcomeSetup/server/setupSteps'
import { ensureRow, type Editing } from '@/features/builder/server/draft'
import type { StoredPage } from '@/features/builder/page'
import type { GuestSetup } from '../guestSite'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Flags in business_users.tours_completed: made before the account existed, and waiting to go live on the first dashboard visit. */
export const FREE_SITE = 'free_site'
export const FREE_SITE_PENDING = 'free_site_pending'

/**
 * Saves a site built before its account existed into the new account:
 * location, weekly hours, services (no photos) and the page as the draft.
 * The welcome steps it covers are marked done, and the site is flagged to go
 * live on the owner's first dashboard visit (publishFreeSiteAction).
 */
export async function saveGuestSite(supabase: Supabase, businessId: string, setup: GuestSetup, page: StoredPage, timezone: string): Promise<boolean> {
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

