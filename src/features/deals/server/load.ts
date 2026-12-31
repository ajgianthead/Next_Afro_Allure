// Loads what pricing needs (deals, plan, fee settings) for a business.
// Server-only helpers, not server actions. Tolerates the deals migration not
// having run yet (no deals, no fee).

import type { SupabaseClient } from '@supabase/supabase-js'
import { DateTime } from 'luxon'
import { feeTierFor, type FeeTier } from '@/lib/fees'
import { effectivePlanType, type PlanType } from '@/lib/beta'
import { resolveTimezone } from '@/lib/timezone'
import { dealFromRow, publicDeals, type Deal } from '../deals'
import { parseProcessingFee, showsAllInPrices, type ProcessingFee } from '../processingFee'

type Db = SupabaseClient<any, any, any>

export interface PricingSetup {
    deals: Deal[]
    growth: boolean
    tier: FeeTier
    fee: ProcessingFee
    /** Prices shown with the fee in (California). */
    allIn: boolean
    zone: string
    /** Today on the business's calendar. */
    today: string
}

/** The same, safe for a public page: no code deals, no usage counts. */
export type PublicPricing = PricingSetup

export async function loadDeals(db: Db, businessId: string): Promise<Deal[]> {
    const { data, error } = await db.from('deals').select('*').eq('business_id', businessId).order('created_at')
    if (error) return []
    return (data ?? []).map(dealFromRow)
}

/** Deals, plan, fee tier and the active policy's processing fee. */
export async function loadPricingSetup(db: Db, businessId: string, policyRow?: Record<string, any> | null): Promise<PricingSetup> {
    const { data: biz } = await db.from('business_users').select('plan_type, subscription_status, account_settings, booking_policies').eq('business_id', businessId).maybeSingle()
    let policy = policyRow
    if (policy === undefined && biz?.booking_policies) {
        const { data } = await db.from('business_policies').select('*').eq('id', biz.booking_policies).maybeSingle()
        policy = data
    }
    const settings = (biz?.account_settings ?? {}) as any
    const zone = resolveTimezone(settings?.timezone)
    return {
        deals: await loadDeals(db, businessId),
        growth: effectivePlanType(biz?.plan_type as PlanType | null) === 'GROWTH',
        tier: feeTierFor(biz),
        fee: parseProcessingFee(policy?.processing_fee),
        allIn: showsAllInPrices(settings?.business_address?.state),
        zone,
        today: DateTime.now().setZone(zone).toISODate()!,
    }
}

/** For booking pages, websites and openings. */
export async function loadPublicPricing(db: Db, businessId: string): Promise<PublicPricing> {
    const setup = await loadPricingSetup(db, businessId)
    return { ...setup, deals: publicDeals(setup.deals, { today: setup.today, growth: setup.growth }) }
}

/** No earlier booking with this business under this email or phone. */
export async function isNewClient(db: Db, businessId: string, email: string, phone: string): Promise<boolean> {
    const e = email.trim().toLowerCase()
    const p = phone.trim()
    if (!e && !p) return false
    const filters: string[] = []
    if (e && !/[,()]/.test(e)) filters.push(`client_metadata->>email.ilike.${e.replace(/[\\%_]/g, c => `\\${c}`)}`)
    if (p && /^[+\d\s().-]+$/.test(p)) filters.push(`client_metadata->>phoneNumber.eq.${p.replace(/[(),]/g, '')}`)
    if (!filters.length) return false
    const { count, error } = await db.from('appointments').select('id', { count: 'exact', head: true })
        .eq('business', businessId).not('status', 'in', '(CANCELLED,DENIED)').or(filters.join(','))
    if (error) return false
    return (count ?? 0) === 0
}
