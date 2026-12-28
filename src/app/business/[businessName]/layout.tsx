import { notFound, redirect } from 'next/navigation'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { bookingUrl } from '@/lib/bookingUrl'

/**
 * Keeps links shared before a business's URL name changed working: if no
 * business has this url_name but one lists it in legacy_url_names (filled by
 * the subdomain-slug migration and by URL edits), send visitors there. A
 * name no business has, now or before, is a real 404 (the site, /book and
 * /refer used to answer with a 200 error page or a 500).
 */
export default async function BusinessLayout({
    children,
    params,
}: {
    children: React.ReactNode
    params: Promise<{ businessName: string }>
}) {
    const { businessName } = await params
    const name = decodeURIComponent(businessName)
    // An unclaimed account that expired: its site and booking page are down.
    if (name.startsWith('expired-')) notFound()
    // The service role: visitors aren't signed in, and business_users isn't
    // readable without it. Only existence and the public url_name are read.
    const supabase = createAdminClient()

    const { data: current, error } = await supabase
        .from('business_users')
        .select('business_id')
        .eq('url_name', name)
        .limit(1)
    if (error) throw new Error(`Could not look up business "${name}": ${error.message}`)
    if (!current || current.length === 0) {
        const { data: renamed } = await supabase
            .from('business_users')
            .select('url_name')
            .contains('legacy_url_names', [name.toLowerCase()])
            .limit(1)
        if (renamed && renamed[0]?.url_name) redirect(bookingUrl(renamed[0].url_name))
        notFound()
    }

    return <>{children}</>
}
