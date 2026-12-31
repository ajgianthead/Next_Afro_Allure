import { notFound } from 'next/navigation'
import { BookingSettingsPage } from '../loadPage'
import type { BookingSettingsSection } from '../bookingSettingsClient'

export const dynamic = 'force-dynamic'

const SECTIONS: BookingSettingsSection[] = ['payments', 'scheduling', 'policies']

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
    const { section } = await params
    if (!SECTIONS.includes(section as BookingSettingsSection)) notFound()
    return <BookingSettingsPage section={section as BookingSettingsSection} />
}
