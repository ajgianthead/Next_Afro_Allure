import type { Metadata } from 'next'
import DmBookingClient from '../dmBookingClient'

export const metadata: Metadata = {
    title: 'How DM Booking Works | AfroAllure',
    description: 'See exactly how AfroAllure turns your Instagram DMs into a fully automated booking and payment system.',
}

export default function HowItWorksPage() {
    return <DmBookingClient />
}
