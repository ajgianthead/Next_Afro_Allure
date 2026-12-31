import { redirect } from 'next/navigation'
import { fetchUser } from '../../actions'
import { loadCalendarSettings } from '@/features/calendar/server/actions'
import CalendarSyncClient from '@/features/calendar/components/CalendarSyncClient'

export const dynamic = 'force-dynamic'

export default async function Page() {
    const user = await fetchUser()
    if (!user) redirect('/login')
    return <CalendarSyncClient initial={await loadCalendarSettings()} />
}
