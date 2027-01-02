import { notFound } from 'next/navigation'
import { releaseById } from '@/features/updates/server/queries'
import { PageTitle } from '../../ui'
import { UpdateEditor } from '../UpdateEditor'

export const dynamic = 'force-dynamic'

export default async function EditUpdatePage({ params }: { params: Promise<{ id: string }> }) {
    const release = await releaseById((await params).id)
    if (!release) notFound()
    return (
        <>
            <PageTitle>Edit update</PageTitle>
            <UpdateEditor key={release.id} release={release} />
        </>
    )
}
