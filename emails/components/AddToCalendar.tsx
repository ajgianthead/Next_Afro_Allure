import * as React from 'react'
import { Row, Column, Link } from '@react-email/components'
import { googleCalendarUrl } from '../../src/features/calendar/ics'
import { SITE_URL as BASE_URL } from '../../src/lib/siteUrl'

/** "Add to calendar" links for a client: Google, and an .ics file for Apple/Outlook. */
export function AddToCalendar({ appointmentId, businessId, businessName, service, start, end, address }: {
    appointmentId: string
    businessId: string
    businessName: string
    service: string
    start: string
    end: string
    address?: string
}) {
    const location = address && address !== 'No business address' ? address : undefined
    const google = googleCalendarUrl({ title: `${service} with ${businessName}`, start, end, location, details: `Booked with ${businessName} on AfroAllure.` })
    const ics = `${BASE_URL}/api/calendar/appointment/${appointmentId}?b=${businessId}`
    const link = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#1A1818', textDecoration: 'underline', margin: '0 10px' }
    return (
        <Row style={{ margin: '4px 0 20px 0' }}>
            <Column style={{ textAlign: 'center', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#6F6863' }}>
                Add to calendar:
                <Link href={google} style={link}>Google</Link>
                <Link href={ics} style={link}>Apple / Outlook (.ics)</Link>
            </Column>
        </Row>
    )
}
