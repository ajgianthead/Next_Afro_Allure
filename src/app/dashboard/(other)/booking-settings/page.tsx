import { BookingSettingsPage } from './loadPage'

export const dynamic = 'force-dynamic'

// All booking settings on one page (the sidebar opens one part at a time; tours use this).
export default function Page() {
    return <BookingSettingsPage />
}
