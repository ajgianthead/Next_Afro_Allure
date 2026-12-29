import * as React from 'react'
import { Section, Row, Column, Img } from '@react-email/components'
import { SITE_URL } from '../../src/lib/siteUrl'

/** AfroAllure's logo image for emails (absolute: email clients can't load relative paths). */
export const EMAIL_LOGO_URL = `${SITE_URL}/images/logo_transparent_background.png`

interface EmailHeaderProps {
    goldAccent?: boolean
}

/** The top of every email AfroAllure sends as itself: the logo on a light band. */
export function EmailHeader({ goldAccent = false }: EmailHeaderProps) {
    return (
        <Section
            id="aa-email-header"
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
