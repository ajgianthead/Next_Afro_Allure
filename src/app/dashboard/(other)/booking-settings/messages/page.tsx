import { redirect } from 'next/navigation'
import { fetchBusinessUser, fetchUser } from '../../actions'
import { effectivePlanType } from '@/lib/beta'
import { parseCustomMessages } from '@/features/messages/messages'
import MessagesSettingsClient from '@/features/messages/components/MessagesSettingsClient'

export const dynamic = 'force-dynamic'

export default async function Page() {
    const user = await fetchUser()
    if (!user) redirect('/login')
    const business = await fetchBusinessUser(user.id)
    const s = (business.account_settings ?? {}) as Record<string, any>
    return (
        <MessagesSettingsClient
            businessName={business.business_name ?? 'Your business'}
            growth={effectivePlanType(business.plan_type as any) === 'GROWTH'}
            initial={{
                notifications: { email: s.notifications?.email !== false, email_24: !!s.notifications?.email_24, email_1: !!s.notifications?.email_1 },
                app_reminders: { email_24: !!s.app_reminders?.email_24, email_1: !!s.app_reminders?.email_1 },
                messages: parseCustomMessages(s.messages),
            }}
        />
    )
}
