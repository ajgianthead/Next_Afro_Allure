import { describe, expect, it } from 'vitest'
import { cleanDeclineMessage, isOpenRequest, isUnansweredRequest, needsApproval, requestExpiry, timeLeftLabel } from './requests'

const now = Date.parse('2027-01-05T12:00:00Z')

describe('booking requests', () => {
    it('needs approval only when it is on and there is no deposit', () => {
        expect(needsApproval({ manual_approval: true, deposit: { enabled: false } })).toBe(true)
        expect(needsApproval({ manual_approval: true, deposit: { enabled: true } })).toBe(false)
        expect(needsApproval({ manual_approval: false, deposit: { enabled: false } })).toBe(false)
        // Before the migration the column isn't there.
        expect(needsApproval({ deposit: { enabled: false } })).toBe(false)
        expect(needsApproval(null)).toBe(false)
    })
    it('runs out after 24 hours, or when the appointment starts', () => {
        expect(requestExpiry(now, '2027-01-09T12:00:00Z')).toBe('2027-01-06T12:00:00.000Z')
        expect(requestExpiry(now, '2027-01-05T15:00:00Z')).toBe('2027-01-05T15:00:00.000Z')
    })
    it('tells requests apart from other pending appointments', () => {
        expect(isOpenRequest({ status: 'PENDING', approval_expires_at: 'x', approval_outcome: null })).toBe(true)
        expect(isOpenRequest({ status: 'PENDING' })).toBe(false)
        expect(isOpenRequest({ status: 'CONFIRMED', approval_expires_at: 'x', approval_outcome: 'accepted' })).toBe(false)
        expect(isUnansweredRequest({ status: 'CANCELLED', approval_expires_at: 'x', approval_outcome: null })).toBe(true)
    })
    it('says how long is left', () => {
        expect(timeLeftLabel('2027-01-06T11:30:00Z', now)).toBe('Answer within 23 hours')
        expect(timeLeftLabel('2027-01-05T13:00:00Z', now)).toBe('Answer within 1 hour')
        expect(timeLeftLabel('2027-01-05T12:01:00Z', now)).toBe('Answer within 1 minute')
        expect(timeLeftLabel('2027-01-05T11:00:00Z', now)).toBe('About to expire')
    })
    it('trims the decline note', () => {
        expect(cleanDeclineMessage('  sorry  ')).toBe('sorry')
        expect(cleanDeclineMessage(undefined)).toBe('')
        expect(cleanDeclineMessage('a'.repeat(900))).toHaveLength(500)
    })
})
