import { getAllSupportTickets } from '../data'
import SupportPanel from '../SupportPanel'
import { PageTitle } from '../ui'

export const dynamic = 'force-dynamic'

export default async function AdminSupportPage() {
    const tickets = await getAllSupportTickets()
    return (
        <>
            <PageTitle>Support tickets</PageTitle>
            <SupportPanel supportTickets={tickets as any} />
        </>
    )
}
