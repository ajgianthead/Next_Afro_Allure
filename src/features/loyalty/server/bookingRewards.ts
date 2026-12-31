'use server'

import { guardPublicAction } from '@/lib/abuse/guard'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { describeReward, isRewardUsable, normalizeRewardCode, rewardFromRow } from '../loyalty'
import { clientIdForContact } from './applyReward'
import { dealAmountText, dealConditionsText, dealFromRow, normalizeDealCode, usesGrowthRules, type Deal } from '@/features/deals/deals'
import { getEffectivePlanType } from '@/lib/businessPlan'
import { DateTime } from 'luxon'

/** A deal code (Growth), when the code isn't a loyalty reward. */
async function checkDealCode(db: ReturnType<typeof createAdminClient>, businessId: string, code: string): Promise<RewardCodeCheck | null> {
    const c = normalizeDealCode(code)
    if (!c) return null
    const { data: rows, error } = await db.from('deals').select('*').eq('business_id', businessId).not('code', 'is', null)
    if (error) return null
    const row = (rows ?? []).find((r: any) => normalizeDealCode(r.code) === c)
    if (!row) return null
    const deal = dealFromRow(row)
    if (!deal.active) return { ok: false, error: "That code isn't active right now." }
    const today = DateTime.now().toISODate()!
    if (deal.endsOn && deal.endsOn < today) return { ok: false, error: 'That deal has ended.' }
    if (deal.maxUses != null && deal.uses >= deal.maxUses) return { ok: false, error: 'That deal has been fully used.' }
    if (usesGrowthRules(deal) && (await getEffectivePlanType(db, businessId)) !== 'GROWTH') return { ok: false, error: "That code doesn't work here." }
    const conditions = dealConditionsText(deal)
    return { ok: true, text: `${dealAmountText(deal)}: ${deal.name}${conditions ? ` (${conditions})` : ''}`, deal: { ...deal, uses: 0, maxUses: null } }
}

export type RewardCodeCheck = { ok: true; text: string; deal?: Deal } | { ok: false; error: string }

/**
 * Checks a reward code a client typed while booking online, so they know
 * before paying. Public endpoint: it only says whether the code works for the
 * person booking. The discount itself is applied (and re-checked) when the
 * booking is made.
 */
export async function checkRewardCodeAction(businessId: string, code: string, email: string, phone: string): Promise<RewardCodeCheck> {
    const normalized = normalizeRewardCode(code)
    if (!normalized) return { ok: false, error: 'Enter your reward code.' }
    // Stops guessing codes by brute force. Rate limits only: the field has no
    // Turnstile widget, so a token check failed every code once Turnstile was on.
    const blocked = await guardPublicAction('reward-code', { skipTurnstile: true, perIp: { max: 20, window: '10 m' } })
    if (blocked) return { ok: false, error: blocked }
    if (!/^[0-9a-f-]{36}$/i.test(businessId)) return { ok: false, error: "That code doesn't work here." }
    if (!email.trim() && !phone.trim()) return { ok: false, error: 'Add your email and phone first.' }

    const db = createAdminClient()
    const { data: row } = await db.from('loyalty_rewards').select('*').eq('business_id', businessId).eq('code', normalized).maybeSingle()
    if (!row) return (await checkDealCode(db, businessId, code)) ?? { ok: false, error: "That code doesn't work here." }
    const reward = rewardFromRow(row)
    if (!isRewardUsable(reward)) return { ok: false, error: reward.status === 'used' ? 'That code was already used.' : 'That code has expired.' }
    const owner = await clientIdForContact(db, email, phone)
    if (!owner || owner !== row.client_id) return { ok: false, error: 'Use the email or phone your code was sent to.' }
    return { ok: true, text: describeReward(reward) }
}
