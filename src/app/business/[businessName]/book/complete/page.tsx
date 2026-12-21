import { fetchBusinessSiteTheme } from '@/features/automatedBooking/server/siteTheme'
import { BookCompleteClient } from './bookCompleteClient'

export const dynamic = 'force-dynamic'

export const metadata = {
    title: 'Appointment Booked',
    robots: { index: false, follow: false },
}

export default async function Page({ params }: { params: Promise<{ businessName: string }> }) {
    const { businessName } = await params
    const site = await fetchBusinessSiteTheme({ urlName: decodeURIComponent(businessName) })
    return (
        <BookCompleteClient
            urlName={site?.urlName ?? decodeURIComponent(businessName)}
            businessName={site?.businessName ?? ''}
            themeData={site?.theme ?? null}
        />
    )
}
