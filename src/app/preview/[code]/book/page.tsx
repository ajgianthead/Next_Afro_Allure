import { redirect } from 'next/navigation'

/** Booking opens once the owner claims the site; until then Book opens the claim form. */
export default async function PreviewBookPage({ params }: { params: Promise<{ code: string }> }) {
    const { code } = await params
    redirect(`/preview/${encodeURIComponent(code)}?claim=1`)
}
