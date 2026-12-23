import { describe, expect, it } from 'vitest'
import { blankDraft, draftFromPreset, SIMPLE_PRESETS } from '@/features/welcomeSetup/serviceDrafts'
import { emptyGuestSetup, firstIncompleteStep, guestSiteInfo, stepProblem, type GuestSetup } from './guestSite'

function completeSetup(): GuestSetup {
    const setup = emptyGuestSetup()
    return {
        ...setup,
        businessName: 'Braids by Kayla',
        address: { no_address: false, line_1: '12 Peach St', line_2: '', city: 'Atlanta', state: 'ga', zip_code: '30303' },
        services: [draftFromPreset(SIMPLE_PRESETS[0], setup.schedule.id)],
    }
}

describe('free booking site setup', () => {
    it('starts at the intro and needs every step', () => {
        const setup = emptyGuestSetup()
        expect(firstIncompleteStep(setup)).toBe('business')
        expect(stepProblem('business', setup)).toBe('Enter your business name.')
        expect(stepProblem('location', setup)).toBe('Please fix the highlighted fields.')
        expect(stepProblem('services', setup)).toBe('Add at least one service.')
        // The default hours (Mon–Fri) are fine as they are.
        expect(stepProblem('hours', setup)).toBeNull()
    })

    it('is complete once name, location, hours and a priced service are in', () => {
        expect(firstIncompleteStep(completeSetup())).toBeNull()
    })

    it('accepts no fixed location instead of an address', () => {
        const setup = { ...completeSetup(), address: { ...emptyGuestSetup().address, no_address: true } }
        expect(stepProblem('location', setup)).toBeNull()
    })

    it('flags a service without a name or price, naming it', () => {
        const setup = completeSetup()
        const blank = blankDraft(setup.schedule.id)
        expect(stepProblem('services', { ...setup, services: [...setup.services, blank] })).toMatch(/^A service: /)
    })

    it('needs at least one working day', () => {
        const setup = completeSetup()
        const week = setup.schedule.week.map(d => ({ ...d, isChecked: false }))
        expect(stepProblem('hours', { ...setup, schedule: { ...setup.schedule, week } })).toBe('Pick at least one day you work.')
    })

    it('rejects a one-letter or overlong business name', () => {
        expect(stepProblem('business', { ...completeSetup(), businessName: 'K' })).toBe('Enter your business name.')
        expect(stepProblem('business', { ...completeSetup(), businessName: 'x'.repeat(81) })).toMatch(/under 80/)
    })
})

describe('guestSiteInfo', () => {
    it('shows the business the way the live site will', () => {
        const info = guestSiteInfo(completeSetup())
        expect(info.businessName).toBe('Braids by Kayla')
        expect(info.place).toBe('Atlanta, GA')
        expect(info.services).toHaveLength(1)
        expect(info.services[0]).toMatchObject({ name: SIMPLE_PRESETS[0].name, price: '$85', photo: null })
        expect(info.hours).toEqual([{ days: 'Mon–Fri', hours: expect.any(String) }])
        expect(info.reviews).toEqual([])
        expect(info.fallbackBio).toContain('in Atlanta, GA')
    })

    it('has no place for someone who travels to clients', () => {
        const info = guestSiteInfo({ ...completeSetup(), address: { ...emptyGuestSetup().address, no_address: true } })
        expect(info.place).toBeNull()
        expect(info.travels).toBe(true)
    })
})
