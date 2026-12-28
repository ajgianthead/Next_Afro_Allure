import { EMPTY_ADDRESS, validateBusinessAddress, type BusinessAddress } from '@/lib/businessAddress'
import { createDefaultAvailability, type AvailabilityData } from '@/features/availability/utils'
import { fallbackBio, formatHours, priceLabel, type SiteInfo } from '@/features/siteBuilder/siteData'
import { scheduleProblem } from '@/features/welcomeSetup/progress'
import { draftPayload, draftProblem, type ServiceDraft } from '@/features/welcomeSetup/serviceDrafts'

/**
 * A free booking site built at /free-booking before the visitor has an
 * account: what the setup asked for, and the page they're building. It lives
 * in their browser until they sign up, then it's saved to the new account.
 */
export interface GuestSetup {
    businessName: string
    address: BusinessAddress
    /** Starter accounts have one weekly schedule. */
    schedule: AvailabilityData
    services: ServiceDraft[]
}

export const MAX_BUSINESS_NAME = 80
export const MAX_GUEST_SERVICES = 30

export function emptyGuestSetup(): GuestSetup {
    return {
        businessName: '',
        address: { ...EMPTY_ADDRESS },
        schedule: { ...createDefaultAvailability(), name: 'Regular hours' },
        services: [],
    }
}

/** The setup steps, in order; each one must be complete before the next. */
export const GUEST_STEPS = ['intro', 'business', 'location', 'hours', 'services'] as const
export type GuestStep = typeof GUEST_STEPS[number]

export function businessNameProblem(name: string): string | null {
    const trimmed = name.trim()
    if (trimmed.length < 2) return 'Enter your business name.'
    if (trimmed.length > MAX_BUSINESS_NAME) return `Keep your business name under ${MAX_BUSINESS_NAME} characters.`
    return null
}

/** The first thing missing from a step, or null when it's complete. */
export function stepProblem(step: GuestStep, setup: GuestSetup): string | null {
    if (step === 'business') return businessNameProblem(setup.businessName)
    if (step === 'location') return Object.keys(validateBusinessAddress(setup.address, { required: true })).length ? 'Please fix the highlighted fields.' : null
    if (step === 'hours') return scheduleProblem(setup.schedule)
    if (step === 'services') {
        if (!setup.services.length) return 'Add at least one service.'
        if (setup.services.length > MAX_GUEST_SERVICES) return `You can add up to ${MAX_GUEST_SERVICES} services here, and more later.`
        const bad = setup.services.find(d => draftProblem(d))
        return bad ? `${bad.form.name.trim() || 'A service'}: ${draftProblem(bad)}` : null
    }
    return null
}

/** The first unfinished step, or null when the whole setup is complete. */
export function firstIncompleteStep(setup: GuestSetup): GuestStep | null {
    return GUEST_STEPS.find(step => stepProblem(step, setup)) ?? null
}

/** The business as the builder shows it: the same shape the live site gets from the database. */
export function guestSiteInfo(setup: GuestSetup): SiteInfo {
    const name = setup.businessName.trim() || 'Your business'
    const travels = setup.address.no_address
    const city = setup.address.city.trim()
    const state = setup.address.state.trim().toUpperCase()
    const place = !travels && city ? (state ? `${city}, ${state}` : city) : null
    const services = setup.services.map(draftPayload).map(s => ({
        id: s.id,
        name: s.name.trim(),
        description: s.description ?? '',
        category: (s.categories ?? []).map(c => c.trim()).find(Boolean) ?? '',
        photo: null,
        ...priceLabel({ price: s.price, length: s.length, style_options: s.style_options }),
    }))
    return {
        businessName: name,
        urlName: '',
        place,
        travels,
        services,
        hours: formatHours(setup.schedule.week),
        policies: { cancelDays: 0, rescheduleDays: 0, readBeforeBooking: '', deposit: null, lateFee: null, noShowFee: null },
        reviews: [],
        rating: null,
        fallbackBio: fallbackBio(name, services.map(s => s.name), place),
    }
}

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)

/** The setup as sent from the browser, checked for shape before anything reads it. */
export function parseGuestSetup(raw: unknown): GuestSetup | null {
    if (!isObject(raw) || typeof raw.businessName !== 'string' || !isObject(raw.address) || !isObject(raw.schedule) || !Array.isArray(raw.services)) return null
    if (!Array.isArray(raw.schedule.week) || raw.services.some(d => !isObject(d) || !isObject(d.form))) return null
    return {
        businessName: raw.businessName,
        address: { ...EMPTY_ADDRESS, ...raw.address, no_address: !!raw.address.no_address },
        schedule: { id: '', name: String(raw.schedule.name ?? ''), week: raw.schedule.week, specificDates: {} },
        services: raw.services as ServiceDraft[],
    }
}

export function guestSetupProblem(setup: GuestSetup): string | null {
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

// ─── This browser's copy ──────────────────────────────────────────────────────

const STORAGE_KEY = 'aa-free-site:v1'
/** Left untouched this long, a guest site is started over. */
const MAX_AGE = 30 * 24 * 60 * 60 * 1000

export interface StoredGuestSite {
    setup: GuestSetup
    /** The builder page once they've opened the builder; null until then. */
    page: unknown
}

export function readGuestSite(): StoredGuestSite | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return null
        const saved = JSON.parse(raw) as StoredGuestSite & { at: number }
        if (!saved?.setup || Date.now() - saved.at > MAX_AGE) return null
        const empty = emptyGuestSetup()
        return {
            setup: {
                businessName: typeof saved.setup.businessName === 'string' ? saved.setup.businessName : '',
                address: { ...empty.address, ...(saved.setup.address ?? {}) },
                schedule: saved.setup.schedule?.week ? saved.setup.schedule : empty.schedule,
                services: Array.isArray(saved.setup.services) ? saved.setup.services : [],
            },
            page: saved.page ?? null,
        }
    } catch {
        return null
    }
}

export function writeGuestSite(site: StoredGuestSite) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...site, at: Date.now() })) } catch { /* storage full or blocked */ }
}

export function clearGuestSite() {
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* blocked */ }
}
