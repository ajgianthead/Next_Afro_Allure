import { describe, expect, it } from 'vitest'
import { paymentConfigId, paymentMethodChanges } from './paymentMethodChoices'

const on = { display_preference: { preference: 'on' } }
const off = { display_preference: { preference: 'off' } }

describe('paymentMethodChanges', () => {
    it('is null when nothing changed, whatever else the config holds', () => {
        expect(paymentMethodChanges({ card: on, apple_pay: on, cashapp: off } as any, { apple_pay: on, cashapp: off })).toBeNull()
    })
    it('is null for a business with no Stripe config (the page sends empty preferences, Starter forces off)', () => {
        const empty = { display_preference: { preference: undefined } }
        expect(paymentMethodChanges({ google_pay: empty, apple_pay: empty, amazon_pay: empty, cashapp: empty }, {})).toBeNull()
        expect(paymentMethodChanges({ google_pay: off, apple_pay: off, amazon_pay: off, cashapp: off }, undefined)).toBeNull()
        expect(paymentMethodChanges(null, {})).toBeNull()
    })
    it('holds only what changed', () => {
        expect(paymentMethodChanges({ apple_pay: on, google_pay: off, cashapp: on }, { apple_pay: on, google_pay: on })).toEqual({ google_pay: off, cashapp: on })
    })
})

describe('paymentConfigId', () => {
    it('treats empty and quoted-empty ids as none', () => {
        for (const v of [null, undefined, '', '""', ' ']) expect(paymentConfigId(v)).toBeNull()
        expect(paymentConfigId('"pmc_1"')).toBe('pmc_1')
    })
})
