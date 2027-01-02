import { describe, expect, it } from 'vitest'
import { canPayBalance, canShowPaymentQr, collectsBalancesOnline } from './balance'

const base = { status: 'CONFIRMED', service_paid: false, amount_due: 15000, deposit_price: 3000, paid_deposit: true, substraction: true }

describe('canPayBalance', () => {
    it('allows confirmed, unpaid appointments with a balance', () => {
        expect(canPayBalance(base)).toBe(true)
    })
    it('still allows payment after the automatic no-show / incomplete flags', () => {
        expect(canPayBalance({ ...base, status: 'NO_SHOW' })).toBe(true)
        expect(canPayBalance({ ...base, status: 'INCOMPLETE' })).toBe(true)
    })
    it('refuses paid, cancelled, pending or zero-balance appointments', () => {
        expect(canPayBalance({ ...base, service_paid: true })).toBe(false)
        expect(canPayBalance({ ...base, status: 'CANCELLED' })).toBe(false)
        expect(canPayBalance({ ...base, status: 'PENDING' })).toBe(false)
        expect(canPayBalance({ ...base, status: 'COMPLETED' })).toBe(false)
        // Deposit not subtracted from amount_due yet and equal to it → nothing left.
        expect(canPayBalance({ ...base, amount_due: 3000, substraction: false })).toBe(false)
    })
})

describe('canShowPaymentQr', () => {
    it('shows for confirmed appointments that still owe money', () => {
        expect(canShowPaymentQr(base)).toBe(true)
    })
    it('never shows once paid, or for anything but a confirmed appointment', () => {
        expect(canShowPaymentQr({ ...base, service_paid: true })).toBe(false)
        for (const status of ['NO_SHOW', 'INCOMPLETE', 'PENDING', 'PROCESSING', 'CANCELLED', 'COMPLETED']) {
            expect(canShowPaymentQr({ ...base, status })).toBe(false)
        }
    })
    it('never shows when nothing is left to pay', () => {
        expect(canShowPaymentQr({ ...base, amount_due: 0 })).toBe(false)
        expect(canShowPaymentQr({ ...base, amount_due: 3000, substraction: false })).toBe(false)
    })
})

describe('collecting balances online', () => {
    const on = { completed_stripe_onboarding: true }
    it('needs Monetization, and is on unless turned off', () => {
        for (const account_settings of [null, undefined, {}, { end_of_appointment_pay: true }]) expect(collectsBalancesOnline({ ...on, account_settings })).toBe(true)
        expect(collectsBalancesOnline({ ...on, account_settings: { end_of_appointment_pay: false } })).toBe(false)
        for (const completed_stripe_onboarding of [false, null, undefined]) expect(collectsBalancesOnline({ completed_stripe_onboarding, account_settings: { end_of_appointment_pay: true } })).toBe(false)
        expect(collectsBalancesOnline(null)).toBe(false)
    })
})
