import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Preview, Button } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'

export interface RebookReminderProps {
    clientFirstName: string
    businessName: string
    serviceName: string
    /** e.g. "6 weeks" */
    sinceText: string
    bookingUrl: string
    /** Services the business recommends, each with its own "Book" button (empty: one button for bookingUrl). */
    recommendations?: { name: string; url: string }[]
    /** The business's own opening (src/features/messages), tags filled in. */
    intro?: string
}

const serif = "Georgia, 'Times New Roman', serif"
const sans = 'Arial, Helvetica, sans-serif'

export default function RebookReminderEmail({ intro, clientFirstName, businessName, serviceName, sinceText, bookingUrl, recommendations = [] }: RebookReminderProps) {
    return (
        <Html lang="en">
            <Head />
            <Preview>{`It's almost time for your next ${serviceName} with ${businessName}.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>
                    <EmailHeader />
                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>
                                <Text style={{ fontFamily: serif, fontSize: 30, color: '#1A1818', margin: '0 0 12px 0', lineHeight: 1.2 }}>
                                    Time for your next {serviceName}?
                                </Text>
                                <Text style={{ fontFamily: sans, fontSize: 15, color: '#3A3532', margin: '0 0 24px 0', lineHeight: 1.6 }}>
                                    {intro ?? <>Hi {clientFirstName}, it&apos;s been about {sinceText} since your last {serviceName} with {businessName}.
                                    Book now to keep your style fresh and get the time that works for you before it&apos;s taken.</>}
                                </Text>
                                {recommendations.length > 1 ? (
                                    <Section>
                                        <Text style={{ fontFamily: sans, fontSize: 13, color: '#6F6863', margin: '0 0 10px 0', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                            {businessName} recommends
                                        </Text>
                                        {recommendations.map(r => (
                                            <Section key={r.url} style={{ border: '1px solid #E8E2D6', borderRadius: 12, padding: '12px 16px', marginBottom: 10 }}>
                                                <Row>
                                                    <Column style={{ fontFamily: sans, fontSize: 15, color: '#1A1818' }}>{r.name}</Column>
                                                    <Column align="right">
                                                        <Button href={r.url} style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontFamily: sans, fontSize: 13, padding: '9px 16px', borderRadius: 9, textDecoration: 'none' }}>
                                                            {r.name === serviceName ? 'Book again' : 'Book'}
                                                        </Button>
                                                    </Column>
                                                </Row>
                                            </Section>
                                        ))}
                                    </Section>
                                ) : (
                                    <Section style={{ textAlign: 'center' }}>
                                        <Button
                                            href={recommendations[0]?.url ?? bookingUrl}
                                            style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontFamily: sans, fontSize: 14, padding: '12px 24px', borderRadius: 10, textDecoration: 'none' }}
                                        >
                                            {recommendations[0] && recommendations[0].name !== serviceName ? `Book ${recommendations[0].name}` : 'Book my next appointment'}
                                        </Button>
                                    </Section>
                                )}
                            </Column>
                        </Row>
                    </Section>
                    <EmailFooter />
                </Container>
            </Body>
        </Html>
    )
}

RebookReminderEmail.PreviewProps = {
    clientFirstName: 'Ama',
    businessName: 'LadyPlutoLooks',
    serviceName: 'Loc Retwist',
    sinceText: '5 weeks',
    bookingUrl: 'https://ladyplutolooks.afroallure.co/book',
} satisfies RebookReminderProps
