import { createAdminClient } from '@/app/utils/supabase/admin'

/** Records a change the admin made for a business (shown in its History). */
export async function logAdminAction(by: string, businessId: string, action: string, details: Record<string, unknown> = {}) {
    const { error } = await createAdminClient().from('admin_logs').insert({
        log_type: 'admin_action',
        details: { business_id: businessId, action, by, ...details },
    })
    if (error) console.error('[admin] could not write history:', error.message)
}

export interface AdminHistoryEntry {
    id: string
    action: string
    by: string
    at: string
    details: Record<string, unknown>
}

export async function adminHistory(businessId: string): Promise<AdminHistoryEntry[]> {
    const { data } = await createAdminClient()
        .from('admin_logs')
        .select('id, details, created_at')
        .eq('log_type', 'admin_action')
        .eq('details->>business_id', businessId)
        .order('created_at', { ascending: false })
        .limit(50)
    return (data ?? []).map((r: any) => ({
        id: r.id,
        action: r.details?.action ?? '',
        by: r.details?.by ?? '',
        at: r.created_at,
        details: r.details ?? {},
    }))
}
