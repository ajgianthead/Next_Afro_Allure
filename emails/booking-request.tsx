import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { DateTime } from 'luxon'
import type { EmailTemplate } from './new-appointment'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { AppointmentDetailBlock } from './components/AppointmentDetailBlock'
import { SITE_URL as BASE_URL } from '../src/lib/siteUrl'

/**
 * Bookings a business approves itself. To the client: received, declined,
 * expired. To the business: new (someone asked), missed (it ran out).
 */
export type BookingRequestKind = 'received' | 'declined' | 'expired' | 'new' | 'missed'

export const bookingRequestSubject = (kind: BookingRequestKind, businessName: string) => ({
    received: `Request sent to ${businessName}`,
    declined: `${businessName} couldn't take your booking`,
    expired: `Your request to ${businessName} expired`,
    new: 'New booking request: please accept or decline',
    missed: 'A booking request expired',
})[kind]

const copy = (kind: BookingRequestKind, client: string, business: string) => ({
    received: {
        title: 'Your request is in.',
        body: `Hi ${client}, ${business} reviews each booking and will accept or decline yours within 24 hours. Your time is held until then, and we'll email you either way. You're not booked yet.`,
    },
    declined: {
        title: 'Your booking wasn’t accepted.',
        body: `Hi ${client}, ${business} isn't able to take this appointment. You haven't been charged.`,
    },
    expired: {
        title: 'Your request expired.',
        body: `Hi ${client}, ${business} didn't answer in time, so your request has expired and the time is no longer held. You haven't been charged. You're welcome to pick another time.`,
    },
    new: {
        title: 'You have a booking request.',
        body: `${client} would like to book with you. The time is held while you decide. Accept or decline within 24 hours, or the request expires.`,
    },
    missed: {
        title: 'A request expired.',
        body: `${client}'s booking request wasn't answered in time, so it expired and the time is open again. We let them know.`,
    },
})[kind]

const para: React.CSSProperties = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 8px 0', lineHeight: 1.6 }
const button: React.CSSProperties = {
    display: 'inline-block', backgroundColor: '#1A1818', color: '#FAF7F2', borderRadius: 999, padding: '14px 28px',
    fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, fontWeight: 600, textDecoration: 'none',
}

export default function BookingRequest({ kind, serviceName, clientData, businessData, appointmentData, message, bookUrl }: EmailTemplate & {
    kind: BookingRequestKind
    /** The business's note when declining. */
    message?: string | null
    /** The business's booking page (client emails). */
    bookUrl?: string | null
}) {
    const start = DateTime.fromISO(appointmentData.start, { setZone: true })
    const toBusiness = kind === 'new' || kind === 'missed'
    const text = copy(kind, toBusiness ? `${clientData.firstName} ${clientData.lastName}`.trim() : clientData.firstName, businessData.name)
    const action = kind === 'new' ? { href: `${BASE_URL}/dashboard/appointments?request=${appointmentData.id}`, label: 'Accept or decline' }
        : kind === 'received' ? { href: `${BASE_URL}/appointment/${appointmentData.id}/business/${businessData.id}/cancel`, label: 'Cancel request' }
            : (kind === 'declined' || kind === 'expired') && bookUrl ? { href: bookUrl, label: 'Pick another time' }
                : null

    return (
        <Html lang="en">
            <Head />
            <Preview>{text.body}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>
                    <EmailHeader />
                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>
                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 32, color: '#1A1818', fontWeight: 'normal', margin: '0 0 12px 0', lineHeight: 1.2 }}>
                                    {text.title}
                                </Text>
                                <Text style={para}>{text.body}</Text>
                                {message && (
                                    <Text style={{ ...para, backgroundColor: '#FAF7F2', borderRadius: 12, padding: '14px 16px', margin: '12px 0 8px 0', whiteSpace: 'pre-line' }}>
                                        {message}
                                    </Text>
                                )}
                                <AppointmentDetailBlock
                                    date={start.toFormat('cccc, LLLL d, yyyy')}
                                    time={start.toFormat('h:mm a')}
                                    service={serviceName}
                                />
                                {action && (
                                    <Text style={{ margin: '24px 0 0 0' }}>
                                        <Link href={action.href} style={button}>{action.label}</Link>
                                    </Text>
                                )}
                            </Column>
                        </Row>
                    </Section>
                    <EmailFooter showUnsubscribe={!toBusiness} />
                </Container>
            </Body>
        </Html>
    )
}

BookingRequest.PreviewProps = {
    kind: 'received',
    socials: { instagram: 'https://instagram.com/afroallure_' },
    serviceName: 'Loc Retwist',
    clientData: { firstName: 'Ada', lastName: 'Jones' },
    businessData: { id: 'a2c9f0d8-35b8-4eea-81ed-e1926ae2cf90', name: 'Braids by Kayla' },
    appointmentData: { id: '4561ec13-2406-4823-86fd-db3a188f7aa8', start: '2027-01-18T15:00:00.000Z', end: '2027-01-18T17:00:00.000Z' },
} satisfies React.ComponentProps<typeof BookingRequest>
