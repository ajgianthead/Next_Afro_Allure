import { describe, expect, it } from 'vitest'
import { daysLeft, expiryFrom, expiryLabel, hiddenUrlName, purgeDue, reminderDue } from './expiry'

const now = new Date('2027-01-10T12:00:00Z')
const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000).toISOString()

describe('claim expiry', () => {
    it('counts days left', () => {
        expect(daysLeft(expiryFrom(7, now), now)).toBe(7)
        expect(daysLeft(inHours(-1), now)).toBe(0)
    })
    it('sends the three-day reminder, then the one-day reminder, once each', () => {
        expect(reminderDue(inHours(24 * 5), 0, now)).toBeNull()
        expect(reminderDue(inHours(24 * 3), 0, now)).toBe(1)
        expect(reminderDue(inHours(24 * 2), 1, now)).toBeNull()
        expect(reminderDue(inHours(20), 1, now)).toBe(2)
        expect(reminderDue(inHours(20), 2, now)).toBeNull()
        // A late first run skips straight to the latest reminder.
        expect(reminderDue(inHours(20), 0, now)).toBe(2)
        expect(reminderDue(inHours(-1), 0, now)).toBeNull()
    })
    it('deletes 30 days after hiding', () => {
        expect(purgeDue(inHours(-24 * 29), now)).toBe(false)
        expect(purgeDue(inHours(-24 * 30), now)).toBe(true)
    })
    it('frees the web address with a valid placeholder', () => {
        const name = hiddenUrlName('3f2a9c1e-1234-4bcd-9ef0-aa11bb22cc33')
        expect(name).toMatch(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
        expect(name).not.toContain('--')
    })
    it('labels the countdown', () => {
        expect(expiryLabel(null, null, now)).toBeNull()
        expect(expiryLabel(inHours(30), null, now)).toBe('Expires in 2 days')
        expect(expiryLabel(inHours(10), null, now)).toBe('Expires in 1 day')
        expect(expiryLabel(inHours(-2), inHours(-1), now)).toBe('Expired')
    })
})
