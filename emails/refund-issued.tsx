import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Preview } from '@react-email/components'
import { DateTime } from 'luxon'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { AppointmentDetailBlock } from './components/AppointmentDetailBlock'

export interface RefundIssuedProps {
    clientData: { firstName: string; lastName: string }
    businessData: { id: string; name: string; businessAddress: string }
    appointmentData: { id: string; start: string; end: string }
    serviceName: string
    amountRefunded: number
    /** The refund hasn't settled yet (e.g. some bank payment methods). */
    pending: boolean
    /** The appointment was cancelled as part of this refund. */
    cancelled: boolean
    /** Refunded as credit toward a new booking instead of cash. */
    credit?: { code: string; cents: number; expiresAt: string | null } | null
    /** Late cancellation fee charged to the saved card (cents). */
    lateFeeCents?: number
    /** What the cancellation policy said, in a sentence. */
    explanation?: string | null
    socials: { instagram: string }
}

export default function RefundIssuedEmail({ clientData, businessData, appointmentData, serviceName, amountRefunded, pending, cancelled, credit, lateFeeCents = 0, explanation }: RefundIssuedProps) {
    const date = DateTime.fromISO(appointmentData.start, { setZone: true }).toFormat('cccc, LLLL d, yyyy')
    const time = DateTime.fromISO(appointmentData.start, { setZone: true }).toFormat('h:mm a')
    const amount = `$${(amountRefunded / 100).toFixed(2)}`
    const usd = (c: number) => `$${(c / 100).toFixed(2)}`
    const creditUntil = credit?.expiresAt ? DateTime.fromISO(credit.expiresAt).toFormat('LLLL d, yyyy') : null
    const heading = credit ? 'You have credit to rebook.' : amountRefunded > 0 ? (pending ? 'Your refund is on its way.' : 'You’ve been refunded.') : 'Your appointment was cancelled.'
    const preview = credit ? `${businessData.name} gave you ${usd(credit.cents)} in credit.` : amountRefunded > 0 ? `${businessData.name} has refunded you ${amount}.` : `About your cancelled ${serviceName} appointment.`
    const body = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 8px 0', lineHeight: 1.6 } as const

    return (
        <Html lang="en">
            <Head />
            <Preview>{preview}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>

                    <EmailHeader />

                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>

                                <Text
                                    style={{
                                        fontFamily: "Georgia, 'Times New Roman', serif",
                                        fontSize: 32,
                                        color: '#1A1818',
                                        fontWeight: 'normal',
                                        margin: '0 0 12px 0',
                                        lineHeight: 1.2,
                                    }}
                                >
                                    {heading}
                                </Text>
                                {credit ? (
                                    <Text style={body}>
                                        Hi {clientData.firstName}, your {serviceName} appointment was cancelled and {businessData.name} gave
                                        you {usd(credit.cents)} in credit toward a new booking{creditUntil ? `, good until ${creditUntil}` : ''}.
                                        Enter this code when you book: <strong>{credit.code}</strong>
                                    </Text>
                                ) : amountRefunded > 0 ? (
                                    <Text style={body}>
                                        Hi {clientData.firstName}, {businessData.name} has issued you a refund of {amount} for
                                        your {serviceName} appointment{cancelled ? ', which has been cancelled' : ''}.
                                    </Text>
                                ) : (
                                    <Text style={body}>
                                        Hi {clientData.firstName}, your {serviceName} appointment with {businessData.name} was cancelled.
                                    </Text>
                                )}
                                {explanation && !credit && (
                                    <Text style={{ ...body, fontSize: 14, color: '#6F6863' }}>{explanation}</Text>
                                )}
                                {lateFeeCents > 0 && (
                                    <Text style={{ ...body, fontSize: 14 }}>
                                        A {usd(lateFeeCents)} late cancellation fee was charged to your saved card, as agreed when you booked.
                                    </Text>
                                )}

                                <AppointmentDetailBlock
                                    date={date}
                                    time={time}
                                    service={serviceName}
                                    location={businessData.businessAddress}
                                    amount={credit ? usd(credit.cents) : amountRefunded > 0 ? amount : undefined}
                                />

                                {amountRefunded > 0 && !credit && <Text
                                    style={{
                                        fontFamily: 'Arial, Helvetica, sans-serif',
                                        fontSize: 14,
                                        color: '#6F6863',
                                        margin: '16px 0 0 0',
                                        lineHeight: 1.6,
                                    }}
                                >
                                    The refund goes back to the payment method you used. It usually appears within
                                    5–10 business days, depending on your bank. If you have any questions, reach out
                                    to {businessData.name} directly.
                                </Text>}

                            </Column>
                        </Row>
                    </Section>

                    <EmailFooter showUnsubscribe />

                </Container>
            </Body>
        </Html>
    )
}

RefundIssuedEmail.PreviewProps = {
    socials: { instagram: 'https://instagram.com/afroallure_' },
    serviceName: 'Loc Retwist',
    clientData: { firstName: 'Abijah', lastName: 'Nesbitt' },
    businessData: {
        id: 'a2c9f0d8-35b8-4eea-81ed-e1926ae2cf90',
        name: 'LadyPlutoLooks',
        businessAddress: '2800 SW 35th Place, Gainesville, FL 32608',
    },
    appointmentData: {
        id: '4561ec13-2406-4823-86fd-db3a188f7aa8',
        start: '2025-09-18T15:00:00.000Z',
        end: '2025-09-18T17:00:00.000Z',
    },
    amountRefunded: 5000,
    pending: false,
    cancelled: true,
} satisfies RefundIssuedProps
