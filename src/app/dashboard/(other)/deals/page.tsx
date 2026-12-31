import { redirect } from 'next/navigation'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { fetchBusinessUser, fetchUser } from '../actions'
import { getEffectivePlanType } from '@/lib/businessPlan'
import { loadDeals } from '@/features/deals/server/load'
import { DealsClient } from '@/features/deals/components/DealsClient'

export const dynamic = 'force-dynamic'

export default async function Page() {
    const user = await fetchUser()
    if (!user) redirect('/login')
    const business = await fetchBusinessUser(user.id)
    if (!business) redirect('/login')

    const db = createAdminClient()
    const [deals, services, categories, plan] = await Promise.all([
        loadDeals(db, business.business_id),
        db.from('services').select('*').eq('business', business.business_id).order('created_at'),
        db.from('service_categories').select('id, name').eq('business_id', business.business_id).order('position'),
        getEffectivePlanType(db, business.business_id),
    ])
    return (
        <DealsClient
            deals={deals}
            services={((services.data ?? []) as any[]).map(s => ({ id: s.id, name: s.name, category_id: s.category_id ?? null, style_options: s.style_options }))}
            categories={(categories.data ?? []) as any[]}
            growth={plan === 'GROWTH'}
        />
    )
}
