// Prospect sites: websites the admin builds for a stylist before there's an
// account. Pure: shared by the admin pages, the public preview and claim
// pages, the server actions and the claim-expiry task.

import type { AdminPlanChoice } from '@/features/admin/plans'
import { guestSiteInfo, type GuestSetup } from '@/features/freeSite/guestSite'
import type { SiteInfo } from '@/features/siteBuilder/siteData'

export type ProspectStatus = 'draft' | 'sent' | 'claimed' | 'expired'

export interface Prospect {
    id: string
    code: string
    business_name: string
    url_name: string | null
    setup: GuestSetup
    page: unknown
    timezone: string
    plan: AdminPlanChoice
    owner_email: string | null
    consent_note: string | null
    claim_token: string | null
    status: ProspectStatus
    sent_at: string | null
    send_count: number
    expires_at: string | null
    reminders_sent: number
    expired_at: string | null
    expired_state: { url_name: string | null } | null
    claimed_at: string | null
    claimed_business_id: string | null
    created_by: string
    admin_notes: string | null
    created_at: string
    updated_at: string
}

/** Still the admin's to work on: not claimed or expired. */
export const isActive = (p: Pick<Prospect, 'status'>) => p.status === 'draft' || p.status === 'sent'

export { claimPath, previewPath, randomCode } from './codes'

/** The business as the site shows it, before there's an account. */
export function prospectSiteInfo(p: Pick<Prospect, 'setup' | 'url_name'>): SiteInfo {
    return { ...guestSiteInfo(p.setup), urlName: p.url_name ?? '' }
}

export const STATUS_LABEL: Record<ProspectStatus, string> = {
    draft: 'Not sent',
    sent: 'Sent',
    claimed: 'Claimed',
    expired: 'Expired',
}
