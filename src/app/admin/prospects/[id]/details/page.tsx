import { notFound } from 'next/navigation'
import { getProspect } from '@/features/prospects/server/queries'
import { parseGuestSetup } from '@/features/freeSite/guestSite'
import { ProspectSetup } from '../../ProspectSetup'

export const dynamic = 'force-dynamic'

/** Edit a prospect site's name, location, hours and services. */
export default async function ProspectDetailsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const p = await getProspect(id)
    const setup = p ? parseGuestSetup(p.setup) : null
    if (!p || !setup) notFound()
    return <ProspectSetup id={p.id} initial={setup} />
}
