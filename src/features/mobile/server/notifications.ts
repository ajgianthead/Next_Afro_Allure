// The app's notification list, and which phones get alerts.

import { createAdminClient } from '@/app/utils/supabase/admin'
import { alertFor, plainTitle, readChoices } from '@/lib/notifications/alerts'
import { isPushToken } from '@/lib/notifications/push'
import { isUuid } from './appointments'
import { MobileError, type MobileContext } from './route'

const SHOWN = 60

export async function listNotifications({ supabase, business }: MobileContext) {
    const mine = () => supabase.from('notifications')
    const [list, unread] = await Promise.all([
        mine().select('id, title, body, type, created_at, read, appointment_id').eq('business_id', business.business_id).order('created_at', { ascending: false }).limit(SHOWN),
        mine().select('id', { count: 'exact', head: true }).eq('business_id', business.business_id).eq('read', false),
    ])
    if (list.error) throw new Error(list.error.message)
    if (unread.error) throw new Error(unread.error.message)
    return {
        unread: unread.count ?? 0,
        items: list.data.map(n => ({
            id: n.id, title: plainTitle(n.title), body: n.body, kind: alertFor(n.type), at: n.created_at, read: n.read,
            appointmentId: n.appointment_id,
        })),
    }
}

/** Marks one as read, or all of them when no id is sent. */
export async function markRead(ctx: MobileContext) {
    const { supabase, business, body } = ctx
    if (body.id !== undefined && !isUuid(body.id)) throw new MobileError('That notification wasn’t found.')
    const all = supabase.from('notifications').update({ read: true }).eq('business_id', business.business_id).eq('read', false)
    const { error } = await (body.id ? all.eq('id', body.id) : all)
    if (error) throw new Error(error.message)
    return listNotifications(ctx)
}

const readToken = (token: unknown) => {
    if (!isPushToken(token)) throw new MobileError('This phone can’t get alerts yet.')
    return token
}

/** Adds this phone, or changes its choices. A phone alerts only the account signed in on it. */
export async function savePhone({ business, body }: MobileContext) {
    const token = readToken(body.token), devices = () => createAdminClient().from('push_devices')
    const { data: known, error } = await devices().select('business_id, alerts').eq('token', token).maybeSingle()
    if (error) throw new Error(error.message)
    const before = known?.business_id === business.business_id ? known.alerts : {}
    const alerts = readChoices({ ...(before as object), ...(body.alerts && typeof body.alerts === 'object' ? body.alerts : {}) })
    const { error: saveError } = await devices().upsert({
        token, business_id: business.business_id, platform: body.platform === 'android' ? 'android' : 'ios', alerts, seen_at: new Date().toISOString(),
    })
    if (saveError) throw new Error(saveError.message)
    return { alerts }
}

/** Signing out, or turning alerts off. */
export async function forgetPhone({ business, body }: MobileContext) {
    const { error } = await createAdminClient().from('push_devices').delete().eq('token', readToken(body.token)).eq('business_id', business.business_id)
    if (error) throw new Error(error.message)
    return { ok: true }
}
