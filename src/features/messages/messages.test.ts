import { describe, expect, it } from 'vitest'
import { customEmailIntro, customSmsText, fillTags, messageProblem, parseCustomMessages, SAMPLE_VALUES } from './messages'
import { smsTemplates } from '@/lib/sms/templates'

describe('custom message wording', () => {
    it('fills tags, case-insensitive, with "there" for a missing first name', () => {
        expect(fillTags('Hi {Client First Name}, {service} on {date} at {time} with {business name}', SAMPLE_VALUES))
            .toBe('Hi Bri, Silk Press on Fri, Jan 15 at 2:00 PM with Your business')
        expect(fillTags('Hi {client first name}', { ...SAMPLE_VALUES, clientFirstName: '' })).toBe('Hi there')
    })

    it('refuses links, unknown tags and long texts', () => {
        expect(messageProblem('Visit https://evil.example', 'email')).toMatch(/links/)
        expect(messageProblem('See braids.com for more', 'sms')).toMatch(/links/)
        expect(messageProblem('Hi {name}', 'email')).toMatch(/Unknown tag/)
        expect(messageProblem('x'.repeat(101), 'sms')).toMatch(/100/)
        expect(messageProblem('See you soon, {client first name}!', 'sms')).toBeNull()
    })

    it('keeps only known types and trims', () => {
        const parsed = parseCustomMessages({ confirmation: { email: '  Hello  ', sms: '' }, bogus: { email: 'x' }, reminder: 'nope' })
        expect(parsed).toEqual({ confirmation: { email: 'Hello' } })
        expect(parseCustomMessages(null)).toEqual({})
    })

    it('uses custom wording only on Growth and only when it is clean', () => {
        const m = { confirmation: { email: 'Yay {client first name}!', sms: 'See you {date}' }, reminder: { email: 'go to x.com' } }
        expect(customEmailIntro(m, 'confirmation', SAMPLE_VALUES, true)).toBe('Yay Bri!')
        expect(customEmailIntro(m, 'confirmation', SAMPLE_VALUES, false)).toBeNull()
        expect(customEmailIntro(m, 'reminder', SAMPLE_VALUES, true)).toBeNull()
        expect(customSmsText(m, 'confirmation', SAMPLE_VALUES, true)).toBe('See you Fri, Jan 15')
    })

    it('custom texts keep the business name, the link and STOP', () => {
        const text = smsTemplates.clientPaymentLink({ business: 'Braids by Kayla', service: 'Silk Press', url: 'https://afroallure.co/p/abc', custom: 'Pay when ready:' })
        expect(text).toBe('Braids by Kayla: Pay when ready: https://afroallure.co/p/abc Reply STOP to opt out.')
        const long = smsTemplates.clientConfirmation({ business: 'Braids by Kayla', service: 'x', when: 'y', custom: 'a'.repeat(100) })
        expect(long.startsWith('Braids by Kayla: ')).toBe(true)
        expect(long.endsWith('Reply STOP to opt out.')).toBe(true)
        expect(long.length).toBeLessThanOrEqual(160)
    })
})
