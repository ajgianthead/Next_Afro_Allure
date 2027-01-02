'use server'

// Prospect sites: the admin builds a stylist's website before there's an
// account, shares a preview, then sends a claim link. The account is created
// when the owner claims the site (claimProspectAction). Admin actions check
// adminUser() themselves: server actions are public endpoints.

import { recordTermsAgreement } from '@/features/updates/server/record'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'
import { createAdminClient } from '@/app/utils/supabase/admin'
import { createClient } from '@/app/utils/supabase/server'
import { adminUser } from '@/lib/auth/requireFounder'
import { appOrigin } from '@/lib/appOrigin'
import { guardPublicAction } from '@/lib/abuse/guard'
import { slugify, SLUG_MIN_LENGTH, validateSlug } from '@/lib/businessSlug'
import { resolveTimezone } from '@/lib/timezone'
import { BusinessUser } from '@/lib/businessUser/BusinessUser'
import { DEFAULT_FREE_DAYS, daysFromNow, planChoiceProblem, planFields, type AdminPlanChoice } from '@/features/admin/plans'
import { logAdminAction } from '@/features/admin/server/audit'
import { DEFAULT_EXPIRY_DAYS, expiryFrom, isExpiryDays, type ExpiryDays } from '@/features/claimExpiry/expiry'
import { guestSetupProblem, parseGuestSetup } from '@/features/freeSite/guestSite'
import { saveGuestSite } from '@/features/freeSite/server/saveGuestSite'
import { MAX_PAGE_BYTES, sanitizePage } from '@/features/builder/page'
import type { Supabase } from '@/features/welcomeSetup/server/setupSteps'
import ProspectSiteEmail from '../../../../emails/prospect-site'
import { previewPath, randomCode, type Prospect } from '../model'
import { claimLink, deleteProspect, hideProspect, reviveProspect, urlNameTaken } from './lifecycle'
import { claimableProspect } from './queries'

const FROM = 'AfroAllure <noreply@reminder.afroallure.co>'
const NOT_ALLOWED = { ok: false as const, error: 'Not allowed.' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

const db = () => createAdminClient() as any
const now = () => new Date().toISOString()

async function load(id: string): Promise<Prospect | null> {
    const { data } = await db().from('prospect_sites').select('*').eq('id', id).maybeSingle()
    return data as Prospect | null
}

const refresh = (id?: string) => {
    revalidatePath('/admin/prospects')
    if (id) revalidatePath(`/admin/prospects/${id}`)
}

/** A free web address made from the business name ("kaylas-braids", then "kaylas-braids-2"…). */
async function freeUrlName(name: string, exceptId?: string): Promise<string> {
    let base = slugify(name).slice(0, 56).replace(/-+$/g, '')
    if (base.length < SLUG_MIN_LENGTH) base = 'business'
    for (let n = 1; n < 500; n++) {
        const candidate = n === 1 ? base : `${base}-${n}`
        if (validateSlug(candidate)) continue
        if (!(await urlNameTaken(db(), candidate, exceptId))) return candidate
    }
    return `${base}-${Date.now().toString(36)}`
}

const dateIn = (iso: string, timeZone: string) =>
    new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone })

// ─── Admin: make and edit ────────────────────────────────────────────────────

/** Starts a prospect site from the setup (name, location, hours, services). Expires in 14 days unless changed. */
export async function createProspectAction(input: { setup: unknown; timezone: string }): Promise<Result<{ id: string }>> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const setup = parseGuestSetup(input?.setup)
    if (!setup) return { ok: false, error: 'The details could not be read.' }
    const problem = guestSetupProblem(setup)
    if (problem) return { ok: false, error: problem }

    const name = setup.businessName.trim()
    const plan: AdminPlanChoice = { kind: 'growth_free', until: daysFromNow(DEFAULT_FREE_DAYS) }
    for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error } = await db().from('prospect_sites').insert({
            code: randomCode(12),
            business_name: name,
            url_name: await freeUrlName(name),
            setup,
            timezone: resolveTimezone(input.timezone),
            plan,
            expires_at: expiryFrom(DEFAULT_EXPIRY_DAYS),
            created_by: admin.email,
        }).select('id').single()
        if (!error && data) {
            refresh()
            return { ok: true, data: { id: data.id } }
        }
        // A clash on the code or web address (made at the same moment): try again.
        if (error?.code !== '23505') return { ok: false, error: error?.message ?? 'Could not save the site.' }
    }
    return { ok: false, error: 'Could not save the site. Please try again.' }
}

/** Saves edited details (services, hours, location, name). */
export async function saveProspectSetupAction(id: string, raw: unknown): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const setup = parseGuestSetup(raw)
    if (!setup) return { ok: false, error: 'The details could not be read.' }
    const problem = guestSetupProblem(setup)
    if (problem) return { ok: false, error: problem }
    const { error } = await db().from('prospect_sites')
        .update({ setup, business_name: setup.businessName.trim(), updated_at: now() })
        .eq('id', id).in('status', ['draft', 'sent'])
    if (error) return { ok: false, error: error.message }
    refresh(id)
    return { ok: true, data: undefined }
}

/** The builder's autosave for a prospect site. */
export async function saveProspectPageAction(id: string, raw: unknown): Promise<Result<{ savedAt: string }>> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    if (JSON.stringify(raw ?? null).length > MAX_PAGE_BYTES) return { ok: false, error: 'The page is too large to save.' }
    const clean = sanitizePage(raw)
    if (!clean.ok) return clean
    const at = now()
    const { error } = await db().from('prospect_sites').update({ page: clean.page, updated_at: at }).eq('id', id).in('status', ['draft', 'sent'])
    if (error) return { ok: false, error: 'Could not save. Please try again.' }
    return { ok: true, data: { savedAt: at } }
}

export interface ProspectSettings {
    urlName: string
    timezone: string
    plan: AdminPlanChoice
    notes: string
}

/** Web address, time zone, the plan they get when they claim, and private notes. */
export async function saveProspectSettingsAction(id: string, s: ProspectSettings): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const p = await load(id)
    if (!p) return { ok: false, error: 'Site not found.' }
    const planProblem = planChoiceProblem(s.plan)
    if (planProblem) return { ok: false, error: planProblem }
    const fields: Record<string, unknown> = { timezone: resolveTimezone(s.timezone), plan: s.plan, admin_notes: s.notes.trim() || null, updated_at: now() }
    const urlName = s.urlName.trim().toLowerCase()
    if (p.status === 'draft' || p.status === 'sent') {
        if (urlName !== p.url_name) {
            const problem = validateSlug(urlName)
            if (problem) return { ok: false, error: problem }
            if (await urlNameTaken(db(), urlName, id)) return { ok: false, error: 'That web address is taken.' }
            fields.url_name = urlName
        }
    }
    const { error } = await db().from('prospect_sites').update(fields).eq('id', id)
    if (error) return { ok: false, error: error.code === '23505' ? 'That web address is taken.' : error.message }
    refresh(id)
    return { ok: true, data: undefined }
}

// ─── Admin: send, expiry ─────────────────────────────────────────────────────

/** Emails the owner their site with the claim link. Can be sent again (same link). */
export async function sendProspectAction(id: string, input: { email: string; consentNote: string }): Promise<Result> {
    const admin = await adminUser()
    if (!admin) return NOT_ALLOWED
    const email = input.email.trim().toLowerCase()
    if (!EMAIL.test(email)) return { ok: false, error: 'Enter the owner\'s email address.' }
    if (!input.consentNote.trim()) return { ok: false, error: 'Note how the owner agreed, for example "Instagram DM, Dec 9".' }
    const p = await load(id)
    if (!p) return { ok: false, error: 'Site not found.' }
    if (p.status === 'claimed') return { ok: false, error: 'They already claimed it.' }
    if (p.status === 'expired') return { ok: false, error: 'This site expired. Revive it first.' }
    if (!p.page) return { ok: false, error: 'Build the website first (open the builder once).' }
    const { data: existing } = await db().from('business_users').select('business_id').eq('email', email).maybeSingle()
    if (existing) return { ok: false, error: 'That email already has an AfroAllure account.' }

    const { error: saveError } = await db().from('prospect_sites').update({
        owner_email: email, consent_note: input.consentNote.trim(), updated_at: now(),
    }).eq('id', id)
    if (saveError) return { ok: false, error: saveError.message }

    const sent = await emailClaimLink({ ...p, owner_email: email })
    if (!sent.ok) return sent
    await db().from('prospect_sites').update({ status: 'sent', sent_at: now(), send_count: (p.send_count ?? 0) + 1 }).eq('id', id)
    refresh(id)
    return { ok: true, data: undefined }
}

async function emailClaimLink(p: Prospect): Promise<Result> {
    if (!p.owner_email) return { ok: false, error: 'No email for the owner yet.' }
    const origin = await appOrigin()
    const link = await claimLink(db(), p.id, origin)
    if (!link.ok) return link
    try {
        const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: FROM,
            to: p.owner_email,
            subject: `We made ${p.business_name} a website`,
            react: ProspectSiteEmail({
                businessName: p.business_name,
                previewUrl: `${origin}${previewPath(p.code)}`,
                claimUrl: link.data,
                claimBy: p.expires_at ? dateIn(p.expires_at, p.timezone) : null,
            }),
        })
        if (error) return { ok: false, error: `The email didn't send: ${error.message}` }
    } catch (err: any) {
        return { ok: false, error: `The email didn't send: ${err?.message ?? err}` }
    }
    return { ok: true, data: undefined }
}

/** Sets when an unclaimed site comes down: `days` from now, or never. Restarts the reminders. */
export async function setProspectExpiryAction(id: string, days: ExpiryDays | null): Promise<Result> {
    if (!(await adminUser())) return NOT_ALLOWED
    if (days !== null && !isExpiryDays(days)) return { ok: false, error: 'Pick 7, 14 or 30 days.' }
    const { error } = await db().from('prospect_sites')
        .update({ expires_at: days ? expiryFrom(days) : null, reminders_sent: 0, updated_at: now() })
        .eq('id', id).in('status', ['draft', 'sent'])
    if (error) return { ok: false, error: error.message }
    refresh(id)
    return { ok: true, data: undefined }
}

export async function expireProspectNowAction(id: string): Promise<Result> {
    if (!(await adminUser())) return NOT_ALLOWED
    const r = await hideProspect(db(), id)
    if (r.ok) refresh(id)
    return r
}

export async function reviveProspectAction(id: string, days: ExpiryDays): Promise<Result<{ urlName: string | null; wanted: string | null }>> {
    if (!(await adminUser())) return NOT_ALLOWED
    if (!isExpiryDays(days)) return { ok: false, error: 'Pick 7, 14 or 30 days.' }
    const r = await reviveProspect(db(), id, days)
    if (!r.ok) return r
    // Its old address was taken meanwhile: give it a new one.
    if (!r.data.urlName) {
        const p = await load(id)
        if (p) {
            const urlName = await freeUrlName(p.business_name, id)
            await db().from('prospect_sites').update({ url_name: urlName }).eq('id', id)
            r.data.urlName = urlName
        }
    }
    refresh(id)
    return r
}

export async function deleteProspectAction(id: string): Promise<Result> {
    if (!(await adminUser())) return NOT_ALLOWED
    const r = await deleteProspect(db(), id)
    if (r.ok) refresh()
    return r
}

// ─── Public: the owner ───────────────────────────────────────────────────────

/**
 * From the preview's "Claim it" bar: emails the claim link. With no email on
 * file yet, the one given becomes the owner's; otherwise the link goes to the
 * email on file (so a forwarded preview can't be claimed by someone else).
 */
export async function requestClaimLinkAction(input: { code: string; email: string; turnstileToken: string | null }): Promise<Result<{ sentTo: string }>> {
    const code = String(input?.code ?? '')
    const blocked = await guardPublicAction('claim-link', {
        turnstileToken: input?.turnstileToken ?? null,
        perIp: { max: 5, window: '1 h' },
        perKey: { key: code, max: 5, window: '1 d' },
    })
    if (blocked) return { ok: false, error: blocked }
    const email = String(input?.email ?? '').trim().toLowerCase()
    if (!EMAIL.test(email)) return { ok: false, error: 'Enter your email address.' }

    const { data } = await db().from('prospect_sites').select('*').eq('code', code).maybeSingle()
    const p = data as Prospect | null
    if (!p || (p.status !== 'draft' && p.status !== 'sent') || !p.page) return { ok: false, error: 'This site is no longer available.' }

    let to = p.owner_email
    if (!to) {
        const { data: existing } = await db().from('business_users').select('business_id').eq('email', email).maybeSingle()
        if (existing) return { ok: false, error: 'That email already has an AfroAllure account. Log in, or use another email.' }
        to = email
        await db().from('prospect_sites').update({ owner_email: email, consent_note: p.consent_note ?? 'Asked to claim from the preview link', updated_at: now() }).eq('id', p.id)
    }
    const sent = await emailClaimLink({ ...p, owner_email: to })
    if (!sent.ok) return { ok: false, error: 'The email didn\'t send. Please try again.' }
    await db().from('prospect_sites').update({ status: 'sent', sent_at: p.sent_at ?? now(), send_count: (p.send_count ?? 0) + 1 }).eq('id', p.id)
    return { ok: true, data: { sentTo: maskEmail(to) } }
}

function maskEmail(email: string): string {
    const [user, domain] = email.split('@')
    return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${domain}`
}

/**
 * The owner claims their site: creates their account (with the plan the admin
 * chose), saves the site, services, hours and location into it, signs them in
 * and sends them to the dashboard, where the site goes live.
 */
export async function claimProspectAction(input: { code: string; token: string; password: string; acceptedTerms: boolean }): Promise<Result> {
    // The emailed link's secret proves it's the owner, so no bot check; only a rate limit.
    const blocked = await guardPublicAction('claim-site', { skipTurnstile: true, perIp: { max: 10, window: '1 h' } })
    if (blocked) return { ok: false, error: blocked }
    const p = await claimableProspect(String(input?.code ?? ''), String(input?.token ?? ''))
    if (!p) return { ok: false, error: 'This link isn\'t valid any more. Ask us for a new one.' }
    if (!input.acceptedTerms) return { ok: false, error: 'Please accept the Terms of Service and Privacy Policy to continue.' }
    const password = String(input.password ?? '')
    if (password.length < 8) return { ok: false, error: 'Use at least 8 characters for your password.' }

    const setup = parseGuestSetup(p.setup)
    if (!setup) return { ok: false, error: 'Your site could not be read. Reply to our email and we\'ll fix it.' }
    const page = p.page ? sanitizePage(p.page) : null
    const email = p.owner_email!
    const admin = db()

    // Mark it claimed first, so a second click can't make a second account. The web address is
    // released from the prospect so the new account can take it.
    const { data: locked } = await admin.from('prospect_sites')
        .update({ status: 'claimed', claimed_at: now(), url_name: null, updated_at: now() })
        .eq('id', p.id).eq('status', 'sent').select('id')
    if (!locked?.length) return { ok: false, error: 'This site was already claimed. Log in to continue.' }
    const undo = () => admin.from('prospect_sites').update({ status: 'sent', claimed_at: null, url_name: p.url_name }).eq('id', p.id)

    let businessId: string
    try {
        businessId = await BusinessUser.createForOwner({
            email,
            name: setup.businessName.trim(),
            urlName: p.url_name ?? undefined,
            timezone: p.timezone,
            address: setup.address,
            consentNote: p.consent_note ?? 'Claimed their site',
        })
    } catch (err: any) {
        await undo()
        const msg = String(err?.message ?? '')
        if (/already exists/i.test(msg)) return { ok: false, error: 'An account with this email already exists. Log in instead, or reply to our email.' }
        return { ok: false, error: 'We couldn\'t create your account. Please try again, or reply to our email.' }
    }

    const { data: biz } = await admin.from('business_users').select('user_id').eq('business_id', businessId).single()
    await admin.auth.admin.updateUserById(biz.user_id, { password, user_metadata: { account_type: 'business', needs_password_setup: false, signup_source: 'admin' } })
    const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
    await admin.from('business_users').update({
        ...planFields(p.plan),
        claimed_at: now(),
        invited_at: p.sent_at,
        invite_count: p.send_count ?? 0,
        tos_accepted_at: now(),
        tos_ip_address: ip,
    }).eq('business_id', businessId)
    await recordTermsAgreement({ businessId, userId: biz.user_id, ip, newAccount: true })

    const saved = page?.ok
        ? await saveGuestSite(admin as Supabase, businessId, setup, page.page, p.timezone).catch(error => {
            console.error('Claim: saving the site failed for', businessId, error)
            return false
        })
        : false
    if (!saved) console.error('Claim: the site was not saved for', businessId)
    await admin.from('prospect_sites').update({ claimed_business_id: businessId }).eq('id', p.id)
    await logAdminAction(email, businessId, 'claimed_site', { prospect: p.id, built_by: p.created_by })

    const supabase = await createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) return { ok: false, error: 'Your account is ready. Log in with your email and new password.' }
    return { ok: true, data: undefined }
}
