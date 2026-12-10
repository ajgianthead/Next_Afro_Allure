import { listBusinesses } from '@/features/admin/server/queries'
import { BusinessesTable } from './BusinessesTable'
import { ButtonLink, PageTitle } from '../ui'

export const dynamic = 'force-dynamic'

export default async function AdminBusinessesPage() {
    const businesses = await listBusinesses()
    return (
        <>
            <PageTitle action={<ButtonLink href="/admin/businesses/new" primary>New business</ButtonLink>}>Businesses</PageTitle>
            <BusinessesTable businesses={businesses} />
        </>
    )
}
