import { NewBusinessForm } from './NewBusinessForm'
import { PageTitle } from '../../ui'

export const dynamic = 'force-dynamic'

export default function AdminNewBusinessPage() {
    return (
        <>
            <PageTitle>New business</PageTitle>
            <NewBusinessForm bookingDomain="afroallure.co" />
        </>
    )
}
