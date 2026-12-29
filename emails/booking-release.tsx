import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'

interface BookingReleaseEmailProps {
    clientFirstName: string
    businessName: string
    /** "March", or "March and April". */
    label: string
    bookingUrl: string
}

const sans = 'Arial, Helvetica, sans-serif'

/** Sent when a business that opens a month at a time releases its next dates, to clients who asked. */
export default function BookingReleaseEmail({ clientFirstName, businessName, label, bookingUrl }: BookingReleaseEmailProps) {
    return (
        <Html lang="en">
            <Head />
            <Preview>{`${label} is open for booking with ${businessName}.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>
                    <EmailHeader />
                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px', textAlign: 'center' }}>
                                <Text style={{ fontFamily: sans, fontSize: 12, color: '#6F6863', letterSpacing: '0.14em', textTransform: 'uppercase', margin: '0 0 10px 0' }}>Bookings are open</Text>
                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 32, color: '#1A1818', fontWeight: 'normal', margin: '0 0 14px 0', lineHeight: 1.2 }}>
                                    {label} is open.
                                </Text>
                                <Text style={{ fontFamily: sans, fontSize: 15, color: '#3A3532', margin: '0 0 24px 0', lineHeight: 1.6 }}>
                                    Hi {clientFirstName}, you asked to hear when {businessName} opened new dates. They&apos;re open now, and the best times go first.
                                </Text>
                                <Link href={bookingUrl} style={{ display: 'inline-block', backgroundColor: '#0F0E0E', color: '#FFFFFF', fontFamily: sans, fontSize: 14, padding: '12px 24px', borderRadius: 10, textDecoration: 'none' }}>
                                    Book my spot
                                </Link>
                            </Column>
                        </Row>
                    </Section>
                    <EmailFooter />
                </Container>
            </Body>
        </Html>
    )
}

BookingReleaseEmail.PreviewProps = {
    clientFirstName: 'Nia',
    businessName: 'Braids by Kayla',
    label: 'March',
    bookingUrl: 'https://braidsbykayla.afroallure.co/book',
} satisfies BookingReleaseEmailProps
