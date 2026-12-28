import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { SITE_URL as BASE_URL } from '../src/lib/siteUrl'

interface ClaimReminderEmailProps {
    businessName: string
    /** "Friday, January 15". */
    expiresOn: string
    /** 1 or 3. */
    daysLeft: number
    /** Where the owner claims it: a set-password link, or a prospect site's claim page. */
    claimUrl: string
    /** Their site, if it's viewable. */
    siteUrl?: string | null
}

const BODY = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 16px 0', lineHeight: 1.6 }
const SMALL = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#6F6863', margin: '0 0 12px 0', lineHeight: 1.6 }

/** Sent 3 days and 1 day before an account or site the admin set up comes down unclaimed. */
export default function ClaimReminderEmail({ businessName, expiresOn, daysLeft, claimUrl, siteUrl }: ClaimReminderEmailProps) {
    const when = daysLeft <= 1 ? 'tomorrow' : `on ${expiresOn}`
    return (
        <Html lang="en">
            <Head />
            <Preview>{`Your ${businessName} website comes down ${when}. Claim it free to keep it.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>

                    <EmailHeader />

                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>

                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 30, color: '#1A1818', fontWeight: 'normal', margin: '0 0 16px 0', lineHeight: 1.2 }}>
                                    {daysLeft <= 1 ? 'Last day to keep your website.' : `Your website comes down ${when}.`}
                                </Text>

                                <Text style={BODY}>
                                    We built {businessName} a website on AfroAllure, ready for clients to book.
                                    {siteUrl ? <> Take a look: <Link href={siteUrl} style={{ color: '#1A1818' }}>{siteUrl.replace(/^https?:\/\//, '')}</Link>.</> : null}
                                </Text>
                                <Text style={BODY}>
                                    It&apos;s yours free. Claim it by {expiresOn} and it stays up, with online booking, deposits and reminders. After that we take it down.
                                </Text>

                                <Row>
                                    <Column style={{ textAlign: 'center', padding: '8px 0 8px 0' }}>
                                        <Link
                                            href={claimUrl}
                                            style={{ display: 'inline-block', backgroundColor: '#1A1818', color: '#FAF7F2', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, fontWeight: 600, textDecoration: 'none', padding: '14px 28px', borderRadius: 999 }}
                                        >
                                            Keep my website →
                                        </Link>
                                    </Column>
                                </Row>

                                <Text style={{ ...SMALL, margin: '24px 0 12px 0' }}>
                                    Not interested? Do nothing and it comes down on its own. Reply if you have questions.
                                </Text>

                            </Column>
                        </Row>
                    </Section>

                    <EmailFooter />

                </Container>
            </Body>
        </Html>
    )
}

ClaimReminderEmail.PreviewProps = {
    businessName: 'Locs by Nia',
    expiresOn: 'Friday, January 15',
    daysLeft: 3,
    claimUrl: `${BASE_URL}/auth/confirm?token_hash=example&type=recovery&next=/set-password`,
    siteUrl: 'https://locsbynia.afroallure.co',
} satisfies ClaimReminderEmailProps
