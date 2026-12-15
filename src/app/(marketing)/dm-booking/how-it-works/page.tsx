import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import DmBookingClient from '../dmBookingClient'

export const metadata: Metadata = pageMetadata({
    title: 'How DM Booking Works',
    description: 'See how AfroAllure turns your Instagram DMs into bookings: create the appointment, send a deposit link, and it confirms itself when paid.',
    path: '/dm-booking/how-it-works',
})

export default function HowItWorksPage() {
    return <DmBookingClient />
}
