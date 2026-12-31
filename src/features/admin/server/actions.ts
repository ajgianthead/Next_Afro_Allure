'use server'

// Done-for-you setup: the admin creates accounts for stylists, invites them to
// claim it, and sets their plan. Server actions are public endpoints, so every
// one checks adminUser() itself and records what it did in the admin history.

import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { adminUser } from '@/lib/auth/requireFounder'
import { appOrigin } from '@/lib/appOrigin'
import { bookingUrl } from '@/lib/bookingUrl'
import { resolveTimezone } from '@/lib/timezone'
import { effectivePlanType } from '@/lib/beta'
import { hasColumn } from '@/lib/db/columns'
import { parseScheduling, schedulingProblem, type BookableService, type SchedulingSettings } from '@/features/availability/scheduling'
import { BusinessUser } from '@/lib/businessUser/BusinessUser'
import { stripe } from '@/lib/stripe/stripeClient'
import { turnOffGrowthPaymentMethods } from '@/lib/stripe/growthPaymentMethods'
import { planChoiceProblem, planFields, type AdminPlanChoice } from '../plans'
import { logAdminAction } from './audit'
import AccountInviteEmail from '../../../../emails/account-invite'
import SiteReadyEmail from '../../../../emails/site-ready'
import { sanitizePage } from '@/features/builder/page'
import { editingBusiness, publishPage } from '@/features/builder/server/draft'
import { expiryFrom, isExpiryDays, type ExpiryDays } from '@/features/claimExpiry/expiry'
import { deleteUnclaimedAccount, hideAccount, reviveAccount, setPasswordLink } from '@/features/claimExpiry/server/lifecycle'

const FROM = 'AfroAllure <noreply@reminder.afroallure.co>'
const NOT_ALLOWED = { ok: false as const, error: 'Not allowed.' }

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string; code?: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface NewBusinessInput {
    email: string
    businessName: string
    urlName: string
    timezone: string
    address: { line_1: string; line_2: string; city: string; state: string; zip_code: string }
    consentNote: string
    plan: AdminPlanChoice
    /** Days the owner has to claim it before it comes down; null never expires. */
    expiryDays: ExpiryDays | null
}

export async function createBusinessAccountAction(input: NewBusinessInput): Promise<Result<{ businessId: string }>> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED

    const email = input.email.trim().toLowerCase()
    const name = input.businessName.trim()
    if (!EMAIL.test(email)) return { ok: false, error: 'Enter the owner\'s email address.' }
    if (!name) return { ok: false, error: 'Enter the business name.' }
    if (!input.consentNote.trim()) return { ok: false, error: 'Note how the owner agreed, for example "Instagram DM, Dec 9".' }
    const planProblem = planChoiceProblem(input.plan)
    if (planProblem) return { ok: false, error: planProblem }

    const a = input.address
    const hasAddress = !!(a.line_1.trim() && a.city.trim() && a.state.trim())

    let businessId: string
    try {
        businessId = await BusinessUser.createForOwner({
            email,
            name,
            urlName: input.urlName.trim().toLowerCase() || undefined,
            timezone: resolveTimezone(input.timezone),
            address: {
                line_1: a.line_1.trim(), line_2: a.line_2.trim(), city: a.city.trim(), state: a.state.trim().toUpperCase(),
                zip_code: a.zip_code.trim(), no_address: !hasAddress,
            },
            consentNote: input.consentNote.trim(),
        })
    } catch (err: any) {
        return { ok: false, error: err?.message ?? 'Could not create the account.' }
    }

    const expiry = isExpiryDays(input.expiryDays) ? { claim_expires_at: expiryFrom(input.expiryDays), claim_reminders_sent: 0 } : {}
    const { error } = await createAdminClient().from('business_users').update({ ...planFields(input.plan), ...expiry } as any).eq('business_id', businessId)
    if (error) return { ok: false, error: `Account created, but the plan wasn't saved: ${error.message}` }

    await logAdminAction(admin.email, businessId, 'created_account', { email, plan: input.plan.kind, consent: input.consentNote.trim() })
    revalidatePath('/admin', 'layout')
    return { ok: true, data: { businessId } }
}

/** Emails the owner a link to set their password (works for 24 hours). Can be sent again. */
export async function sendInviteAction(businessId: string): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const db = createAdminClient()
    const { data: biz } = await db
        .from('business_users')
        .select('business_name, email, url_name, published_site, claimed_at, invite_count, claim_expires_at, claim_expired_at, account_settings')
        .eq('business_id', businessId)
        .single() as any
    if (!biz) return { ok: false, error: 'Business not found.' }
    if (biz.claimed_at) return { ok: false, error: 'They already set their password. If they forgot it, they can use "Forgot password?" on the sign-in page.' }
    if (biz.claim_expired_at) return { ok: false, error: 'This account expired. Revive it first.' }

    const origin = await appOrigin()
    const link = await setPasswordLink(db as any, biz.email, origin)
    if (!link.ok) return { ok: false, error: link.error }
    const setPasswordUrl = link.url
    const timeZone = biz.account_settings?.timezone || 'America/New_York'
    const claimBy = biz.claim_expires_at
        ? new Date(biz.claim_expires_at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone })
        : null
    const site = biz.published_site ? bookingUrl(biz.url_name) : null
    const siteUrl = site && site.startsWith('/') ? `${origin}${site}` : site

    try {
        const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: FROM,
            to: biz.email,
            subject: `${biz.business_name} is set up on AfroAllure`,
            react: AccountInviteEmail({ businessName: biz.business_name, setPasswordUrl, siteUrl, claimBy }),
        })
        if (error) return { ok: false, error: `The email didn't send: ${error.message}` }
    } catch (err: any) {
        return { ok: false, error: `The email didn't send: ${err?.message ?? err}` }
    }

    await db.from('business_users').update({ invited_at: new Date().toISOString(), invite_count: (biz.invite_count ?? 0) + 1 } as any).eq('business_id', businessId)
    await logAdminAction(admin.email, businessId, 'sent_invite', { to: biz.email })
    revalidatePath(`/admin/businesses/${businessId}`)
    return { ok: true, data: undefined }
}

/**
 * Puts a business on Starter, free Growth until a date, or lifetime access.
 * A business paying for Growth through Stripe can only be moved to lifetime,
 * and only with `cancelSubscription` (their subscription is cancelled now,
 * with no further charges).
 */
export async function setPlanAction(businessId: string, choice: AdminPlanChoice, cancelSubscription = false): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const problem = planChoiceProblem(choice)
    if (problem) return { ok: false, error: problem }

    const db = createAdminClient()
    const { data: biz } = await db
        .from('business_users')
        .select('stripe_customer_id, stripe_acc_id, payment_method_config_id, subscription_status')
        .eq('business_id', businessId)
        .single() as any
    if (!biz) return { ok: false, error: 'Business not found.' }

    const subs = biz.stripe_customer_id
        ? (await stripe.subscriptions.list({ customer: biz.stripe_customer_id, status: 'all', limit: 10 })).data
            .filter(s => ['active', 'trialing', 'past_due', 'paused', 'unpaid'].includes(s.status))
        : []
    if (subs.length > 0) {
        if (choice.kind !== 'lifetime') {
            return { ok: false, error: 'They have a Growth subscription in Stripe. They can cancel it in Settings; it moves them to Starter when it ends.' }
        }
        if (!cancelSubscription) {
            return { ok: false, code: 'has_subscription', error: 'They pay for Growth now. Lifetime access cancels that subscription today, with no further charges.' }
        }
    }

    // Saved before cancelling, so the cancellation webhook sees a lifetime account and leaves it alone.
    const { error } = await db.from('business_users').update(planFields(choice) as any).eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }

    for (const sub of subs) {
        try {
            await stripe.subscriptions.cancel(sub.id, { prorate: false })
        } catch (err: any) {
            return { ok: false, error: `Lifetime access is on, but Stripe didn't cancel subscription ${sub.id}: ${err?.message}. Cancel it in Stripe.` }
        }
    }
    if (choice.kind === 'starter') {
        // Wallets (Apple Pay and others) are a Growth feature.
        await turnOffGrowthPaymentMethods(biz.stripe_acc_id, biz.payment_method_config_id)
    }

    await logAdminAction(admin.email, businessId, 'set_plan', {
        plan: choice.kind,
        ...(choice.kind === 'growth_free' ? { until: choice.until } : {}),
        ...(choice.kind === 'lifetime' ? { reason: choice.reason.trim(), cancelled_subscriptions: subs.map(s => s.id) } : {}),
        from: biz.subscription_status ?? 'starter',
    })
    revalidatePath('/admin', 'layout')
    return { ok: true, data: undefined }
}

export interface DepositSetting {
    enabled: boolean
    type: 'flat' | 'percent'
    /** Dollars for flat, percent for percent. */
    value: number
}

/** The business's deposit setting, for the admin's setup panel. */
export async function getDepositAction(businessId: string): Promise<Result<DepositSetting>> {
    if (!(await adminUser())) return NOT_ALLOWED
    const policy = await activePolicy(businessId)
    const d = (policy?.deposit ?? {}) as any
    return { ok: true, data: { enabled: !!d.enabled, type: d.settings?.type === 'flat' ? 'flat' : 'percent', value: Number(d.settings?.value) || (d.settings?.type === 'flat' ? 25 : 20) } }
}

/**
 * Sets the deposit clients pay when they book. Like Booking Settings, it saves
 * a new policy row (appointments keep the one they were booked under) and
 * carries every other rule over. The deposit always comes off the total.
 */
export async function saveDepositAction(businessId: string, deposit: DepositSetting): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    if (deposit.enabled) {
        if (!Number.isFinite(deposit.value) || deposit.value <= 0) return { ok: false, error: 'Enter the deposit amount.' }
        if (deposit.type === 'percent' && deposit.value > 100) return { ok: false, error: 'A percentage deposit can be at most 100%.' }
    }
    const db = createAdminClient()
    const current = await activePolicy(businessId)
    const { id: _id, created_at: _c, updated_at: _u, ...carried } = (current ?? {}) as any
    const { data: inserted, error } = await db.from('business_policies').insert({
        late_fee: { enabled: false },
        no_show: { enabled: false, level: 'strict' },
        ...carried,
        business: businessId,
        deposit: { enabled: deposit.enabled, settings: { type: deposit.type, value: deposit.type === 'flat' ? Math.round(deposit.value * 100) / 100 : Math.round(deposit.value), subtraction: true } },
    }).select('id').single()
    if (error || !inserted) return { ok: false, error: error?.message ?? 'Could not save the deposit.' }
    await db.from('business_users').update({ booking_policies: inserted.id }).eq('business_id', businessId)
    await logAdminAction(admin.email, businessId, 'setup_deposit', { deposit })
    revalidatePath(`/admin/businesses/${businessId}`)
    return { ok: true, data: undefined }
}

export interface AdminSchedulingData {
    scheduling: SchedulingSettings
    /** The policy saved now (Growth options already in it stay usable). */
    saved: SchedulingSettings | null
    services: (BookableService & { availability?: string | null })[]
    availabilities: { id: string; availability_data: any }[]
    timezone: string
    growth: boolean
}

/** Scheduling settings for a business (Booking settings → Scheduling), with what the preview needs. */
export async function getSchedulingAction(businessId: string): Promise<Result<AdminSchedulingData>> {
    if (!(await adminUser())) return NOT_ALLOWED
    const db = createAdminClient()
    const [policy, { data: services }, { data: availabilities }, { data: biz }] = await Promise.all([
        activePolicy(businessId),
        db.from('services').select('*').eq('business', businessId),
        db.from('availabilities').select('id, availability_data').eq('business_id', businessId),
        db.from('business_users').select('account_settings, plan_type').eq('business_id', businessId).single(),
    ])
    const raw = (policy as any)?.scheduling ?? null
    return {
        ok: true,
        data: {
            scheduling: parseScheduling(raw),
            saved: raw ? parseScheduling(raw) : null,
            services: ((services ?? []) as any[]).map(s => ({ id: s.id, name: s.name, length: Number(s.length) || 0, style_options: s.style_options, rest_minutes: s.rest_minutes ?? null, availability: s.availability })),
            availabilities: (availabilities ?? []) as any,
            timezone: resolveTimezone((biz?.account_settings as any)?.timezone),
            growth: effectivePlanType((biz as any)?.plan_type) === 'GROWTH',
        },
    }
}

/** Saves scheduling settings as a new policy row (like Booking settings), carrying every other rule over. */
export async function saveSchedulingAction(businessId: string, value: unknown): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    if (!(await hasColumn('business_policies', 'scheduling'))) return { ok: false, error: 'Run the smart scheduling migration first.' }
    const db = createAdminClient()
    const scheduling = parseScheduling(value)
    const current = await activePolicy(businessId)
    const { data: biz } = await db.from('business_users').select('plan_type').eq('business_id', businessId).single()
    const savedRaw = (current as any)?.scheduling
    const problem = schedulingProblem(scheduling, savedRaw ? parseScheduling(savedRaw) : null, effectivePlanType((biz as any)?.plan_type) === 'GROWTH')
    if (problem) return { ok: false, error: problem }
    const { id: _id, created_at: _c, updated_at: _u, ...carried } = (current ?? {}) as any
    const { data: inserted, error } = await db.from('business_policies').insert({
        late_fee: { enabled: false },
        no_show: { enabled: false, level: 'strict' },
        deposit: { enabled: false, settings: { type: 'percent', value: 20 } },
        ...carried,
        business: businessId,
        scheduling: scheduling as any,
    }).select('id').single()
    if (error || !inserted) return { ok: false, error: error?.message ?? 'Could not save scheduling.' }
    await db.from('business_users').update({ booking_policies: inserted.id }).eq('business_id', businessId)
    await logAdminAction(admin.email, businessId, 'setup_scheduling', { scheduling })
    revalidatePath(`/admin/businesses/${businessId}`)
    return { ok: true, data: undefined }
}

async function activePolicy(businessId: string) {
    const db = createAdminClient()
    const { data: biz } = await db.from('business_users').select('booking_policies').eq('business_id', businessId).single()
    if (biz?.booking_policies) {
        const { data } = await db.from('business_policies').select('*').eq('id', biz.booking_policies).eq('business', businessId).maybeSingle()
        if (data) return data
    }
    const { data } = await db.from('business_policies').select('*').eq('business', businessId).order('created_at', { ascending: false }).limit(1)
    return data?.[0] ?? null
}

async function siteDraft(businessId: string) {
    const db = createAdminClient()
    const [{ data: biz }, { data: editor }] = await Promise.all([
        db.from('business_users').select('business_name, email, url_name, account_source, claimed_at').eq('business_id', businessId).single() as any,
        db.from('web_editors').select('builder_draft').eq('business_id', businessId).maybeSingle() as any,
    ])
    const clean = editor?.builder_draft ? sanitizePage(editor.builder_draft) : null
    return { biz, page: clean?.ok ? clean.page : null }
}

async function emailSiteReady(to: string, businessName: string, mode: 'review' | 'live', url: string): Promise<string | null> {
    try {
        const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: FROM,
            to,
            subject: mode === 'review' ? `Your new ${businessName} website is ready to review` : `Your new ${businessName} website is live`,
            react: SiteReadyEmail({ businessName, mode, url }),
        })
        return error ? error.message : null
    } catch (err: any) {
        return err?.message ?? String(err)
    }
}

/**
 * Emails the owner that the site built for them is in their website editor,
 * as a draft for them to review and publish. Nothing goes live.
 */
export async function sendSiteForReviewAction(businessId: string): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const { biz, page } = await siteDraft(businessId)
    if (!biz) return { ok: false, error: 'Business not found.' }
    if (!page) return { ok: false, error: 'Build their site first: Open website builder.' }
    if (biz.account_source === 'admin' && !biz.claimed_at) {
        return { ok: false, error: 'They haven\'t set a password yet, so they can\'t review it. Publish it instead (they agreed to the setup), and their invite will link to it.' }
    }
    const failed = await emailSiteReady(biz.email, biz.business_name, 'review', `${await appOrigin()}/dashboard/booking-site`)
    if (failed) return { ok: false, error: `The email didn't send: ${failed}` }
    await logAdminAction(admin.email, businessId, 'sent_site_review', { to: biz.email })
    revalidatePath(`/admin/businesses/${businessId}`)
    return { ok: true, data: undefined }
}

/**
 * Publishes the site built for a business. Accounts you set up that they
 * haven't claimed yet can be published straight away (they agreed to the
 * setup); for anyone else, only with `ownerApproved`. Owners who already use
 * AfroAllure get an email that it's live.
 */
export async function publishSiteForBusinessAction(businessId: string, ownerApproved: boolean): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const { biz, page } = await siteDraft(businessId)
    if (!biz) return { ok: false, error: 'Business not found.' }
    if (!page) return { ok: false, error: 'Build their site first: Open website builder.' }
    const unclaimed = biz.account_source === 'admin' && !biz.claimed_at
    if (!unclaimed && !ownerApproved) {
        return { ok: false, error: 'Tick "The owner approved this site" first, or send it to them to review.' }
    }

    const editing = await editingBusiness(businessId)
    if (!editing) return NOT_ALLOWED
    const published = await publishPage(editing, page)
    if (!published.ok) return published

    let note = ''
    if (!unclaimed) {
        const site = bookingUrl(biz.url_name)
        const failed = await emailSiteReady(biz.email, biz.business_name, 'live', site.startsWith('/') ? `${await appOrigin()}${site}` : site)
        if (failed) note = ` (the "it's live" email didn't send: ${failed})`
    }
    await logAdminAction(admin.email, businessId, 'published_site', { owner_approved: ownerApproved, before_claim: unclaimed })
    revalidatePath(`/admin/businesses/${businessId}`)
    return note ? { ok: false, error: `Published${note}.` } : { ok: true, data: undefined }
}

export async function saveAdminNotesAction(businessId: string, notes: string): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const { error } = await createAdminClient()
        .from('business_users')
        .update({ admin_notes: notes.slice(0, 5000) } as any)
        .eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    revalidatePath(`/admin/businesses/${businessId}`)
    return { ok: true, data: undefined }
}

// ─── Claim expiry ────────────────────────────────────────────────────────────

/** Sets when an unclaimed account comes down: `days` from now, or never (null). Restarts the reminders. */
export async function setClaimExpiryAction(businessId: string, days: ExpiryDays | null): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    if (days !== null && !isExpiryDays(days)) return { ok: false, error: 'Pick 7, 14 or 30 days.' }
    const db = createAdminClient()
    const { data: biz } = await db.from('business_users').select('claimed_at, claim_expired_at').eq('business_id', businessId).maybeSingle() as any
    if (!biz) return { ok: false, error: 'Business not found.' }
    if (biz.claimed_at) return { ok: false, error: 'They already claimed it.' }
    if (biz.claim_expired_at) return { ok: false, error: 'This account expired. Revive it instead.' }
    const { error } = await db.from('business_users')
        .update({ claim_expires_at: days ? expiryFrom(days) : null, claim_reminders_sent: 0 } as any)
        .eq('business_id', businessId)
    if (error) return { ok: false, error: error.message }
    await logAdminAction(admin.email, businessId, 'set_expiry', { days })
    revalidatePath('/admin', 'layout')
    return { ok: true, data: undefined }
}

/** Brings back an expired account with a new expiry. */
export async function reviveAccountAction(businessId: string, days: ExpiryDays): Promise<Result<{ urlName: string; gotOldName: boolean }>> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    if (!isExpiryDays(days)) return { ok: false, error: 'Pick 7, 14 or 30 days.' }
    const r = await reviveAccount(createAdminClient() as any, businessId, days)
    if (!r.ok) return r
    await logAdminAction(admin.email, businessId, 'revived_account', { days, url_name: r.urlName })
    revalidatePath('/admin', 'layout')
    return { ok: true, data: { urlName: r.urlName, gotOldName: r.gotOldName } }
}

/** Takes an unclaimed account down now, as if it had expired. */
export async function expireAccountNowAction(businessId: string): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const r = await hideAccount(createAdminClient() as any, businessId)
    if (!r.ok) return r
    await logAdminAction(admin.email, businessId, 'expired_account', {})
    revalidatePath('/admin', 'layout')
    return { ok: true, data: undefined }
}

/** Deletes an unclaimed account for good. */
export async function deleteUnclaimedAccountAction(businessId: string): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const r = await deleteUnclaimedAccount(createAdminClient() as any, businessId)
    if (!r.ok) return r
    await logAdminAction(admin.email, businessId, 'deleted_account', {})
    revalidatePath('/admin', 'layout')
    return { ok: true, data: undefined }
}
