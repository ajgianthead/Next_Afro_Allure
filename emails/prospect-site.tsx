import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { SITE_URL as BASE_URL } from '../src/lib/siteUrl'

interface ProspectSiteEmailProps {
    businessName: string
    /** The site as it looks now. */
    previewUrl: string
    /** Where they make it theirs (set a password, accept the terms). */
    claimUrl: string
    /** "Friday, January 15": when it comes down if unclaimed; null never. */
    claimBy?: string | null
}

const BODY = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 16px 0', lineHeight: 1.6 }
const SMALL = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#6F6863', margin: '0 0 12px 0', lineHeight: 1.6 }

/** Sent from the admin with a website built for the owner before they have an account. */
export default function ProspectSiteEmail({ businessName, previewUrl, claimUrl, claimBy }: ProspectSiteEmailProps) {
    return (
        <Html lang="en">
            <Head />
            <Preview>{`We built ${businessName} a booking website. It's yours free.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>

                    <EmailHeader />

                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>

                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 30, color: '#1A1818', fontWeight: 'normal', margin: '0 0 16px 0', lineHeight: 1.2 }}>
                                    Your website is ready.
                                </Text>

                                <Text style={BODY}>
                                    We built {businessName} a website on AfroAllure, as we talked about: your services, prices and hours, ready for clients to book.{' '}
                                    <Link href={previewUrl} style={{ color: '#1A1818' }}>Take a look</Link>.
                                </Text>
                                <Text style={BODY}>
                                    It&apos;s yours free. Claim it to put it live with online booking, deposits and reminders. You only set a password; everything else is done.
                                    {claimBy ? <> Claim it by <strong>{claimBy}</strong> to keep it.</> : null}
                                </Text>

                                <Row>
                                    <Column style={{ textAlign: 'center', padding: '8px 0 8px 0' }}>
                                        <Link
                                            href={claimUrl}
                                            style={{ display: 'inline-block', backgroundColor: '#1A1818', color: '#FAF7F2', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, fontWeight: 600, textDecoration: 'none', padding: '14px 28px', borderRadius: 999 }}
                                        >
                                            Claim my website →
                                        </Link>
                                    </Column>
                                </Row>

                                <Text style={{ ...SMALL, margin: '24px 0 12px 0' }}>
                                    Not interested? Do nothing and we&apos;ll take it down. If you didn&apos;t ask for this, reply and we&apos;ll delete it.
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

ProspectSiteEmail.PreviewProps = {
    businessName: 'Locs by Nia',
    previewUrl: `${BASE_URL}/preview/abc123def456`,
    claimUrl: `${BASE_URL}/claim/abc123def456?t=example`,
    claimBy: 'Friday, January 15',
} satisfies ProspectSiteEmailProps
