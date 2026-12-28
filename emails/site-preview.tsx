import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { SITE_URL as BASE_URL } from '../src/lib/siteUrl'

interface SitePreviewEmailProps {
    businessName: string
    previewUrl: string
    /** A line from the admin, e.g. what changed. */
    note?: string | null
}

const BODY = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 16px 0', lineHeight: 1.6 }
const SMALL = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#6F6863', margin: '0 0 12px 0', lineHeight: 1.6 }

/** Sent from the admin with a preview of a business's website draft. */
export default function SitePreviewEmail({ businessName, previewUrl, note }: SitePreviewEmailProps) {
    return (
        <Html lang="en">
            <Head />
            <Preview>{`Take a look at the new ${businessName} website before it goes live.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>

                    <EmailHeader />

                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>

                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 30, color: '#1A1818', fontWeight: 'normal', margin: '0 0 16px 0', lineHeight: 1.2 }}>
                                    Your new website is ready to look at.
                                </Text>

                                <Text style={BODY}>
                                    Here&apos;s a preview of the {businessName} website we&apos;re building for you. It isn&apos;t live yet, so take your time.
                                </Text>
                                {note && <Text style={{ ...BODY, whiteSpace: 'pre-line', borderLeft: '3px solid #C9974A', paddingLeft: 14 }}>{note}</Text>}

                                <Row>
                                    <Column style={{ textAlign: 'center', padding: '8px 0 8px 0' }}>
                                        <Link
                                            href={previewUrl}
                                            style={{ display: 'inline-block', backgroundColor: '#1A1818', color: '#FAF7F2', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, fontWeight: 600, textDecoration: 'none', padding: '14px 28px', borderRadius: 999 }}
                                        >
                                            See my website →
                                        </Link>
                                    </Column>
                                </Row>

                                <Text style={{ ...SMALL, margin: '24px 0 12px 0' }}>
                                    Want anything changed? Just reply to this email.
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

SitePreviewEmail.PreviewProps = {
    businessName: 'Locs by Nia',
    previewUrl: `${BASE_URL}/preview/b/abc123def456`,
    note: 'I added your new loc styles and the photos you sent.',
} satisfies SitePreviewEmailProps
