import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import DmBookingLandingClient from './dmBookingLandingClient'

export const metadata: Metadata = pageMetadata({
    title: 'Book by DM. Get Paid Like a Business.',
    description: 'AfroAllure adds deposit collection, appointment confirmations and reminders to the way you already book in your DMs. Free to start.',
    path: '/dm-booking',
})

export default function Page() {
    return <DmBookingLandingClient />
}
