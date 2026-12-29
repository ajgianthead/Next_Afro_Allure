import * as React from 'react'
import { Section, Row, Column, Text, Link, Img } from '@react-email/components'

/**
 * How an email a business's clients get looks: the business's name, logo,
 * colors and fonts (from its booking page, which matches its website when
 * "match my website" is on). Emails still come from AfroAllure's no-reply
 * address; only the look is theirs.
 *
 * No React context here: server code in Next.js can't use createContext. The
 * email renders with AfroAllure's header and footer (ids aa-email-header /
 * aa-email-footer), and src/lib/email/brand.tsx swaps in these two.
 */
export interface EmailBrand {
    name: string
    /** Absolute URL of their logo image, if they have one. */
    logoUrl: string | null
    background: string
    card: string
    text: string
    muted: string
    border: string
    primary: string
    primaryText: string
    accent: string
    /** Google Fonts families (heading, body). */
    headingFont: string
    bodyFont: string
    /** Button corners, e.g. "12px". */
    buttonRadius: string
}

/** The business's header: their logo, or their name in their heading font. Colors are AfroAllure's, swapped after. */
export function BrandHeader({ brand }: { brand: EmailBrand }) {
    return (
        <Section id="aa-brand-header" style={{ backgroundColor: '#FFFFFF', borderRadius: '16px 16px 0 0', borderBottom: '1px solid #F0EBE3' }}>
            <Row>
                <Column style={{ textAlign: 'center', verticalAlign: 'middle', padding: '24px 40px 20px' }}>
                    {brand.logoUrl
                        ? <Img src={brand.logoUrl} alt={brand.name} height="56" style={{ display: 'inline-block', margin: '0 auto', maxHeight: 56, maxWidth: 220, width: 'auto' }} />
                        : <span style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 26, color: '#1A1818', letterSpacing: '-0.01em' }}>{brand.name}</span>}
                </Column>
            </Row>
        </Section>
    )
}

/** The business's footer: their name, and a small line about who runs the booking. */
export function BrandFooter({ brand }: { brand: EmailBrand }) {
    return (
        <Section id="aa-brand-footer" style={{ backgroundColor: '#FAF7F2' }}>
            <Row>
                <Column style={{ padding: '24px 40px', textAlign: 'center' }}>
                    <Text style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#1A1818', margin: '0 0 6px 0', lineHeight: 1.6 }}>
                        {brand.name}
                    </Text>
                    <Text style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 11, color: '#6F6863', margin: 0, lineHeight: 1.6 }}>
                        Booking by <Link href="https://afroallure.co" style={{ color: '#6F6863', textDecoration: 'underline' }}>AfroAllure</Link> · This mailbox isn&apos;t monitored.
                    </Text>
                </Column>
            </Row>
        </Section>
    )
}
