import * as React from 'react'
import { Section, Row, Column, Img } from '@react-email/components'
import { SITE_URL } from '../../src/lib/siteUrl'
import { useEmailBrand } from './brand'

/** AfroAllure's logo image for emails (absolute: email clients can't load relative paths). */
export const EMAIL_LOGO_URL = `${SITE_URL}/images/logo_transparent_background.png`

interface EmailHeaderProps {
    goldAccent?: boolean
}

/** The top of every email AfroAllure sends as itself: the logo on a light band. */
export function EmailHeader({ goldAccent = false }: EmailHeaderProps) {
    const brand = useEmailBrand()
    // A business's email to its clients: their logo, or their name in their heading font.
    if (brand) {
        return (
            <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '16px 16px 0 0', borderBottom: '1px solid #F0EBE3' }}>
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
    return (
        <Section
            style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '16px 16px 0 0',
                borderBottom: goldAccent ? '3px solid #C9974A' : '1px solid #F0EBE3',
            }}
        >
            <Row>
                <Column style={{ textAlign: 'center', verticalAlign: 'middle', padding: '22px 40px 18px' }}>
                    <Img src={EMAIL_LOGO_URL} alt="AfroAllure" width="170" height="53" style={{ display: 'inline-block', margin: '0 auto' }} />
                </Column>
            </Row>
        </Section>
    )
}
