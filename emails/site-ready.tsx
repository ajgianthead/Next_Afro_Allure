import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { SITE_URL as BASE_URL } from '../src/lib/siteUrl'

interface SiteReadyEmailProps {
    businessName: string
    /** 'review': it's in their editor as a draft to publish. 'live': it was published with their OK. */
    mode: 'review' | 'live'
    /** The website editor (review) or the live site (live). */
    url: string
}

const BODY = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 16px 0', lineHeight: 1.6 }

/** Sent from the admin when a website made for a business is ready. */
export default function SiteReadyEmail({ businessName, mode, url }: SiteReadyEmailProps) {
    const review = mode === 'review'
    return (
        <Html lang="en">
            <Head />
            <Preview>{review ? `A new website for ${businessName} is ready for you to review.` : `${businessName}'s new website is live.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>
                    <EmailHeader />
                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>
                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 30, color: '#1A1818', fontWeight: 'normal', margin: '0 0 16px 0', lineHeight: 1.2 }}>
                                    {review ? 'Your new website is ready.' : 'Your new website is live.'}
                                </Text>
                                <Text style={BODY}>
                                    {review
                                        ? `We made a new booking site for ${businessName}. It's saved in your website editor and isn't live yet. Take a look, change anything you like, and press Publish when you're happy with it.`
                                        : `We published the new booking site for ${businessName}, as we talked about. Clients can see it and book from it now. You can change anything in your website editor.`}
                                </Text>
                                <Row>
                                    <Column style={{ textAlign: 'center', padding: '8px 0' }}>
                                        <Link href={url} style={{ display: 'inline-block', backgroundColor: '#1A1818', color: '#FAF7F2', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, fontWeight: 600, textDecoration: 'none', padding: '14px 28px', borderRadius: 999 }}>
                                            {review ? 'Review my website →' : 'See my website →'}
                                        </Link>
                                    </Column>
                                </Row>
                            </Column>
                        </Row>
                    </Section>
                    <EmailFooter />
                </Container>
            </Body>
        </Html>
    )
}

SiteReadyEmail.PreviewProps = {
    businessName: 'Locs by Nia',
    mode: 'review',
    url: `${BASE_URL}/dashboard/booking-site`,
} satisfies SiteReadyEmailProps
