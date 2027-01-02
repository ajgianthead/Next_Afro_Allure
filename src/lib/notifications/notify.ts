// Tells a business something happened: saves it to their notifications (the
// website's bell and the app's list) and alerts their phones. Relative imports
// only: Trigger.dev uses this too.

import type { SupabaseClient } from '@supabase/supabase-js'
import { pushToBusiness, type PushNote } from './push'

/**
 * Returns the error instead of throwing. `quiet` skips the phone alert, for
 * things the business just did themselves.
 */
export async function notifyBusiness(db: SupabaseClient<any, any, any>, note: Omit<PushNote, 'id'>, opts: { quiet?: boolean } = {}) {
    const id = crypto.randomUUID()
    const { error } = await db.from('notifications').insert({ id, ...note, read: false })
    if (!opts.quiet) await pushToBusiness({ ...note, id: error ? undefined : id })
    return { error }
}
