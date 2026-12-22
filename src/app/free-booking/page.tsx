import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/utils/supabase/server'
import { pageMetadata } from '@/lib/seo/metadata'
import { FreeBookingClient } from '@/features/freeSite/components/FreeBookingClient'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = pageMetadata({
    title: 'Free Booking Website for Beauty Pros',
    description: 'Build a free booking website in minutes, with online booking, reminders and your own link. Answer four questions and your site is ready.',
    path: '/free-booking',
})

/**
 * The free booking site link. A business that's signed in goes to its own
 * website builder; anyone else builds one here and makes an account to publish.
 */
export default async function Page() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
        const { data: business } = await supabase.from('business_users').select('business_id').eq('user_id', user.id).maybeSingle()
        if (business) redirect('/dashboard/booking-site')
    }
    return <FreeBookingClient />
}
