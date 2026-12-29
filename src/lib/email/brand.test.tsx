import { describe, expect, it } from 'vitest'
import * as React from 'react'
import { brandedEmail, brandFromTheme, recolor } from './brand'
import { DEFAULT_BOOKING_THEME } from '@/features/automatedBooking/types/theme'
import RebookReminderEmail from '../../../emails/rebook-reminder'

const brand = brandFromTheme('Glow Studio', { ...DEFAULT_BOOKING_THEME, primaryColor: '#B8573A', primaryTextColor: '#FFFFFF', backgroundColor: '#F7EFE5', cardColor: '#FFFDF9', textColor: '#2A1C15', fontFamily: 'Prata', bodyFontFamily: 'Figtree' }, 'https://cdn.example.com/logo.png')

describe('business email brand', () => {
    it('swaps AfroAllure colors and fonts for the business’s', () => {
        const html = '<td style="background-color:#FAF7F2"><p style="color:#1A1818;font-family:Georgia, \'Times New Roman\', serif">Hi</p><a style="background-color:#0F0E0E;color:#FFFFFF;font-family:Arial, Helvetica, sans-serif;border-radius:10px">Book</a></td>'
        const out = recolor(html, brand)
        expect(out).toContain('background-color:#F7EFE5')
        expect(out).toContain('color:#2A1C15')
        expect(out).toContain("font-family:'Prata', Georgia")
        expect(out).toContain('background-color:#B8573A')
        expect(out).toContain("font-family:'Figtree', Arial")
        expect(out).not.toMatch(/#0F0E0E|#1A1818|#FAF7F2/i)
    })
    it('puts the business’s name and logo in the email, not AfroAllure’s logo', async () => {
        const { html } = await brandedEmail(<RebookReminderEmail clientFirstName="Maya" businessName="Glow Studio" serviceName="Silk press" sinceText="8 weeks" bookingUrl="https://example.com/book" />, brand)
        expect(html).toContain('https://cdn.example.com/logo.png')
        expect(html).not.toContain('logo_transparent_background.png')
        expect(html).toContain('Booking by')
        expect(html).toContain('fonts.googleapis.com/css2?family=Prata')
    })
    it('keeps AfroAllure’s look with no brand', async () => {
        const { html } = await brandedEmail(<RebookReminderEmail clientFirstName="Maya" businessName="Glow Studio" serviceName="Silk press" sinceText="8 weeks" bookingUrl="https://example.com/book" />, null)
        expect(html).toContain('logo_transparent_background.png')
    })
})
