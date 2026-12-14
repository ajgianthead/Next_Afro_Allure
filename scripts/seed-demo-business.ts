/**
 * Seeds "Braids by Kayla", a demo business with made-up clients and about
 * nine months of history, for marketing screenshots and recordings.
 *
 *   npx tsx scripts/seed-demo-business.ts
 *
 * Runs against the DEV database only (it refuses any other). Safe to run
 * again: the business, its login, its Stripe account and its website are
 * kept; services, clients, appointments, loyalty, referrals and reviews are
 * wiped and made fresh, with dates relative to today.
 *
 * Loyalty progress and referral rewards are not written by hand: completed
 * appointments go through the same database triggers real ones do.
 */
import { config } from 'dotenv'
import { Client } from 'pg'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { DateTime } from 'luxon'
import { applyTemplate, STYLE_TEMPLATES } from '../src/features/services/components/styleTemplates'
import { gridKey, type StyleOptions } from '../src/features/services/pricing'

config({ path: '.env.local' })

const DEV_REF = 'jdhvgwerexngonfufcbl'
const EMAIL = 'kayla.demo@afroallure.co'
const PASSWORD = 'KaylaDemo2026!'
const NAME = 'Braids by Kayla'
const URL_NAME = 'braidsbykayla'
const ZONE = 'America/New_York'
const DEPOSIT = 5000

// ─── Safety ──────────────────────────────────────────────────────────────────

const connectionString = process.env.SUPABASE_CONNECTION_STRING ?? process.env.NEXT_PUBLIC_SUPABASE_CONNECTION_STRING ?? ''
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!connectionString.includes(DEV_REF) || !supabaseUrl.includes(DEV_REF)) {
    throw new Error(`Refusing to run: .env.local does not point at the dev database (${DEV_REF}).`)
}
if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_')) {
    throw new Error('Refusing to run: STRIPE_SECRET_KEY is not a test key.')
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
const admin = createClient(supabaseUrl, process.env.SUPABASE_ROLE_SECRET_KEY!, { auth: { persistSession: false } })
const db = new Client({ connectionString, ssl: { rejectUnauthorized: false } })

// Same numbers every run, so screenshots taken on different days match.
let seed = 20261207
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]

// ─── Services ────────────────────────────────────────────────────────────────

interface ServiceDef {
    key: string
    name: string
    description: string
    price: number
    length: number
    template?: string
    /** Size and length most clients pick, by label. */
    usual?: [string, string]
    rebookWeeks: number | null
    addons?: boolean
}

const SERVICES: ServiceDef[] = [
    { key: 'knotless', name: 'Knotless Braids', template: 'knotless', usual: ['Medium', 'Mid-back'], price: 0, length: 0, rebookWeeks: 8, addons: true,
        description: 'Lightweight, tension-free braids that start with your natural hair. Pick your size and length when you book.' },
    { key: 'boho', name: 'Boho Knotless', template: 'boho-knotless', usual: ['Medium', 'Waist'], price: 0, length: 0, rebookWeeks: 8, addons: true,
        description: 'Knotless braids with soft curly pieces left out for that boho look. Bring your human hair curls.' },
    { key: 'box', name: 'Box Braids', template: 'box-braids', usual: ['Medium', 'Mid-back'], price: 0, length: 0, rebookWeeks: 8, addons: true,
        description: 'Classic box braids, neat parts, sealed ends.' },
    { key: 'stitch', name: 'Stitch Braids (6–8)', price: 15000, length: 240, rebookWeeks: 4,
        description: '6 to 8 feed-in stitch braids straight back. Hair included.' },
    { key: 'retwist', name: 'Loc Retwist & Style', price: 12000, length: 150, rebookWeeks: 6,
        description: 'Palm-roll retwist, wash and a simple style. Barrel twists or a pin-up available.' },
    { key: 'silk', name: 'Silk Press', price: 9500, length: 120, rebookWeeks: 4,
        description: 'Wash, deep condition, blowout and press. Heat protectant always.' },
    { key: 'kids', name: 'Kids Braids (12 & under)', price: 11000, length: 180, rebookWeeks: 5,
        description: 'Knotless or cornrows with beads for little ones. Snacks and a movie included.' },
]

const ADDONS = [
    { name: 'Wash & blow dry', price: 2500 },
    { name: 'Takedown', price: 4000 },
    { name: 'Beads & cuffs', price: 1500 },
]

// ─── Clients ─────────────────────────────────────────────────────────────────
// lastAgo: days since their last visit. every: days between visits.
// next: days until their next booked appointment (none = they haven't rebooked).

interface ClientDef {
    first: string
    last: string
    service: string
    visits: number
    every: number
    lastAgo: number
    next?: number
    cash?: boolean
    referredBy?: string
    banned?: boolean
    /** Booked once, on a day earlier this month. */
    thisMonth?: boolean
}

const CLIENTS: ClientDef[] = [
    { first: 'Bri', last: 'Thomas', service: 'knotless', visits: 5, every: 56, lastAgo: 20, next: 36 },
    { first: 'Jade', last: 'Morris', service: 'boho', visits: 4, every: 56, lastAgo: 30, next: 26 },
    { first: 'Aaliyah', last: 'Carter', service: 'retwist', visits: 6, every: 42, lastAgo: 10, next: 32 },
    { first: 'Nia', last: 'Robinson', service: 'retwist', visits: 5, every: 42, lastAgo: 60 },
    { first: 'Destiny', last: 'Brooks', service: 'silk', visits: 7, every: 28, lastAgo: 5, next: 23, cash: true },
    { first: 'Imani', last: 'Jackson', service: 'knotless', visits: 3, every: 56, lastAgo: 85 },
    { first: 'Kiara', last: 'Williams', service: 'box', visits: 3, every: 63, lastAgo: 140 },
    { first: 'Tiana', last: 'Harris', service: 'stitch', visits: 6, every: 28, lastAgo: 14, next: 15 },
    { first: 'Maya', last: 'Johnson', service: 'silk', visits: 5, every: 28, lastAgo: 45, cash: true },
    { first: 'Zoe', last: 'Mitchell', service: 'kids', visits: 4, every: 35, lastAgo: 7, next: 28 },
    { first: 'Ebony', last: 'Davis', service: 'knotless', visits: 2, every: 56, lastAgo: 200 },
    { first: 'Simone', last: 'Walker', service: 'boho', visits: 2, every: 70, lastAgo: 25, next: 45 },
    { first: 'Jasmine', last: 'Lewis', service: 'silk', visits: 8, every: 21, lastAgo: 3, next: 18 },
    { first: 'Amara', last: 'Okafor', service: 'retwist', visits: 5, every: 35, lastAgo: 12, next: 23 },
    { first: 'Ciara', last: 'Young', service: 'stitch', visits: 3, every: 35, lastAgo: 52, cash: true },
    { first: 'Brianna', last: 'King', service: 'box', visits: 2, every: 63, lastAgo: 30, next: 33 },
    { first: 'Taylor', last: 'Green', service: 'silk', visits: 1, every: 28, lastAgo: 35 },
    { first: 'Monique', last: 'Scott', service: 'knotless', visits: 1, every: 56, lastAgo: 70 },
    // Regulars who joined over the year, so revenue grows month to month.
    { first: 'Keisha', last: 'Lawson', service: 'silk', visits: 15, every: 21, lastAgo: 4, next: 17 },
    { first: 'Danielle', last: 'Owens', service: 'retwist', visits: 9, every: 35, lastAgo: 6, next: 29 },
    { first: 'Mariah', last: 'Fields', service: 'silk', visits: 12, every: 14, lastAgo: 2, next: 12, cash: true },
    { first: 'Erica', last: 'Grant', service: 'stitch', visits: 9, every: 21, lastAgo: 3, next: 18 },
    { first: 'Courtney', last: 'Bell', service: 'knotless', visits: 5, every: 49, lastAgo: 4, next: 45 },
    { first: 'Kennedy', last: 'Ross', service: 'kids', visits: 6, every: 28, lastAgo: 5, next: 23 },
    { first: 'Shay', last: 'Coleman', service: 'box', visits: 3, every: 56, lastAgo: 9, next: 47 },
    { first: 'Trinity', last: 'Wade', service: 'retwist', visits: 4, every: 35, lastAgo: 11, next: 24 },
    { first: 'Olivia', last: 'Pierce', service: 'boho', visits: 2, every: 63, lastAgo: 6, next: 57 },
    { first: 'Janelle', last: 'Moore', service: 'silk', visits: 4, every: 21, lastAgo: 2, next: 19 },
    // Friends Bri and Jade sent with their referral links.
    { first: 'Lauren', last: 'Adams', service: 'knotless', visits: 1, every: 56, lastAgo: 40, referredBy: 'Bri' },
    { first: 'Kendra', last: 'Hill', service: 'boho', visits: 1, every: 56, lastAgo: 15, referredBy: 'Bri' },
    { first: 'Sasha', last: 'Price', service: 'knotless', visits: 0, every: 56, lastAgo: 0, next: 9, referredBy: 'Bri' },
    { first: 'Nicole', last: 'Baker', service: 'silk', visits: 1, every: 28, lastAgo: 22, referredBy: 'Jade' },
    // Banned after a no-show and a late cancel.
    { first: 'Tasha', last: 'Reed', service: 'box', visits: 0, every: 0, lastAgo: 0, banned: true },
    // New clients whose deposits aren't paid yet (Pending).
    { first: 'Renee', last: 'Ford', service: 'knotless', visits: 0, every: 0, lastAgo: 0 },
    { first: 'Gabrielle', last: 'Turner', service: 'silk', visits: 0, every: 0, lastAgo: 0 },
    // Paid the deposit but not the balance yet (Incomplete).
    { first: 'Alexis', last: 'Ward', service: 'stitch', visits: 0, every: 0, lastAgo: 0 },
    // Booked for today, whatever day the script runs.
    { first: 'Ayanna', last: 'Hughes', service: 'silk', visits: 0, every: 0, lastAgo: 0 },
    { first: 'Tamara', last: 'Glover', service: 'retwist', visits: 0, every: 0, lastAgo: 0 },
    { first: 'Bianca', last: 'Rhodes', service: 'stitch', visits: 0, every: 0, lastAgo: 0 },
    // New clients who came in earlier this month, so the month so far is busy.
    ...([
        ['Brielle', 'Dawson', 'knotless'], ['Chanel', 'Ellis', 'silk'], ['Dominique', 'Frazier', 'stitch'], ['Essence', 'Gaines', 'retwist'],
        ['Faith', 'Holloway', 'silk'], ['Gia', 'Ingram', 'box'], ['Halle', 'Jennings', 'silk'], ['India', 'Knox', 'stitch'],
        ['Jordan', 'Lyons', 'boho'], ['Kenya', 'Mack', 'retwist'], ['Leah', 'Nash', 'silk'], ['Morgan', 'Oakes', 'stitch'],
        ['Naomi', 'Parks', 'knotless'], ['Paris', 'Quinn', 'silk'], ['Raven', 'Sims', 'retwist'], ['Sierra', 'Tate', 'silk'],
    ] as const).map(([first, last, service]): ClientDef => ({ first, last, service, visits: 0, every: 0, lastAgo: 0, thisMonth: true })),
]

const REVIEWS = [
    { name: 'Bri T.', rating: 5, details: 'Kayla is the only person I trust with my hair. My knotless lasted 8 weeks and still looked fresh. Booking and paying the deposit took two minutes.' },
    { name: 'Aaliyah C.', rating: 5, details: 'Gentle with my locs, always on time, and the reminders mean I never forget my retwist.' },
    { name: 'Destiny B.', rating: 5, details: 'Best silk press in Atlanta. Bouncy, healthy and no heat damage.' },
    { name: 'Jade M.', rating: 5, details: 'My boho braids were a whole vibe. The studio is clean and she plays the best music.' },
    { name: 'Zoe\'s mom', rating: 5, details: 'So patient with my daughter. She actually asks when she can go back!' },
    { name: 'Tiana H.', rating: 4, details: 'Neat stitch braids every time. Book early, her Saturdays fill up fast.' },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

const q = (sql: string, params: unknown[] = []) => db.query(sql, params)

const phoneFor = (i: number) => `(404) 555-${String(110 + i * 7).padStart(4, '0')}`
const emailFor = (c: ClientDef) => `${c.first}.${c.last}@example.com`.toLowerCase()

/** Kayla works Tuesday to Saturday, 8am to 7pm (5pm on Saturdays). */
const OPEN = 8 * 60
const closeOf = (d: DateTime) => (d.weekday === 6 ? 17 : 19) * 60
const HOLIDAYS = ['01-01', '07-04', '11-26', '12-24', '12-25', '12-31']
const workday = (d: DateTime) => d.weekday >= 2 && d.weekday <= 6 && !HOLIDAYS.includes(d.toFormat('MM-dd'))

/** Busy minutes per day (non-cancelled appointments can't overlap). */
const busy = new Map<string, [number, number][]>()

/** Reserves the first free slot on `day` itself, or returns null when it's full or closed. */
function slotOn(day: DateTime, minutes: number, preferred: number): DateTime | null {
    const d = day.startOf('day')
    if (!workday(d)) return null
    const taken = busy.get(d.toISODate()!) ?? []
    // Long braid days start at opening and may run past closing.
    const latest = Math.max(OPEN, closeOf(d) - minutes)
    const starts: number[] = []
    for (let s = Math.min(preferred, latest); s <= latest; s += 30) starts.push(s)
    for (let s = OPEN; s < Math.min(preferred, latest); s += 30) starts.push(s)
    const start = starts.find(s => !taken.some(([a, b]) => s < b && a < s + minutes))
    if (start === undefined) return null
    taken.push([start, start + minutes])
    busy.set(d.toISODate()!, taken)
    return d.plus({ minutes: start })
}

/** The first free slot on or near `day`, moving a day at a time when it's full. */
function slot(day: DateTime, minutes: number, preferred: number, forward = true): DateTime {
    let d = day.startOf('day')
    for (let tries = 0; tries < 60; tries++, d = d.plus({ days: forward ? 1 : -1 })) {
        const when = slotOn(d, minutes, preferred)
        if (when) return when
    }
    throw new Error(`No free slot near ${day.toISODate()}`)
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function ensureBusiness(): Promise<string> {
    const existing = await q('select business_id from business_users where email = $1', [EMAIL])
    if (existing.rows[0]) return existing.rows[0].business_id

    const taken = await q('select 1 from business_users where url_name = $1', [URL_NAME])
    if (taken.rows[0]) throw new Error(`url_name ${URL_NAME} is already used by another business`)

    const { data, error } = await admin.auth.admin.createUser({
        email: EMAIL, password: PASSWORD, email_confirm: true, user_metadata: { account_type: 'business' },
    })
    if (error) throw new Error(`Could not create the login: ${error.message}`)

    const account = await stripe.accounts.create({
        controller: { stripe_dashboard: { type: 'express' }, fees: { payer: 'application' }, losses: { payments: 'application' } },
    })
    const customer = await stripe.customers.create({ email: EMAIL, name: NAME })
    const base = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'
    const link = await stripe.accountLinks.create({
        account: account.id, type: 'account_onboarding', collection_options: { fields: 'eventually_due' },
        refresh_url: `${base}/onboarding/${account.id}`, return_url: `${base}/onboarding/${account.id}/return`,
    })

    const row = await q(
        `insert into business_users (business_name, user_id, email, stripe_acc_id, stripe_customer_id, current_onboarding_link, url_name, default_availability, tos_accepted_at)
         values ($1, $2, $3, $4, $5, $6, $7, '', now()) returning business_id`,
        [NAME, data.user.id, EMAIL, account.id, customer.id, link.url, URL_NAME],
    )
    return row.rows[0].business_id
}

async function wipe(b: string) {
    // Linked clients, plus the demo's own clients that a ban in the dashboard unlinked.
    const clientIds = (await q(
        `select client from business_clients where business = $1
         union select client_id from client_users where email = any($2::text[])`,
        [b, CLIENTS.map(emailFor)],
    )).rows.map(r => r.client)
    await q('delete from referral_rewards where business_id = $1', [b])
    await q('delete from referrals where business_id = $1', [b])
    await q('delete from referral_codes where business_id = $1', [b])
    await q('delete from loyalty_ledger where business_id = $1', [b])
    await q('delete from loyalty_rewards where business_id = $1', [b])
    await q('delete from notifications where business_id = $1', [b])
    await q('delete from booking_waitlist where business_id = $1', [b])
    await q('delete from appointments where business = $1', [b])
    await q('delete from banned_clients where business_id = $1', [b])
    await q('delete from business_clients where business = $1', [b])
    // Only clients no other business knows.
    if (clientIds.length) {
        await q(`delete from client_users c where c.client_id = any($1::uuid[])
                 and not exists (select 1 from business_clients x where x.client = c.client_id)`, [clientIds])
    }
    await q('delete from services where business = $1', [b])
    await q('delete from service_addons where business_id = $1', [b])
    await q('delete from reviews where business_id = $1', [b])
    await q('delete from business_policies where business = $1', [b])
    await q('delete from availabilities where business_id = $1', [b])
}

async function main() {
    await db.connect()
    const b = await ensureBusiness()
    await q('begin')
    try {
        await wipe(b)
        await seed_(b)
        await q('commit')
    } catch (err) {
        await q('rollback')
        throw err
    }
    console.log(`\nDone. ${NAME} is ready on the dev database.`)
    console.log(`  Log in:   ${EMAIL}`)
    console.log(`  Password: ${PASSWORD}`)
    console.log(`  Business: ${b}`)
    await db.end()
}

async function seed_(b: string) {
    const now = DateTime.now().setZone(ZONE)
    const toursDone = Object.fromEntries([
        'welcome', 'welcome_location', 'welcome_hours', 'welcome_services', 'welcome_policies', 'welcome_website',
        'addons', 'clients', 'rewards', 'openings', 'services', 'settings', 'waitlist', 'analytics', 'dashboard', 'referrals',
        'webBuilder', 'appointments', 'availability', 'monetization', 'manualBooking', 'notifications', 'bookingSettings', 'webBuilderManage',
    ].map(k => [k, true]))

    // Hours: Tuesday to Saturday (the week starts on Monday).
    const day = (on: boolean, end = 19) => ({ isChecked: on, timeRanges: [{ start: { hour: 8, minute: 0 }, end: { hour: end, minute: 0 } }] })
    const availId = (await q(`insert into availabilities (availability_data, business_id) values ('{}', $1) returning id`, [b])).rows[0].id
    await q('update availabilities set availability_data = $1 where id = $2', [{
        id: availId, name: 'Regular hours', specificDates: {},
        week: [day(false), day(true), day(true), day(true), day(true), day(true, 17), day(false)],
    }, availId])

    const policyId = (await q(
        `insert into business_policies (business, deposit, late_fee, no_show, no_show_fee, reschedule_limit, reschedule_day_limit, cancel_day_limit, book_ahead_value, important_info, read_before_booking)
         values ($1, $2, $3, $4, $5, 2, 2, 2, '2 months', $6, $7) returning id`,
        [b,
            { enabled: true, settings: { type: 'flat', value: DEPOSIT / 100, subtraction: true } },
            { enabled: false },
            { level: 'moderate', enabled: true },
            { type: 'flat', value: 50, enabled: false },
            'Studio is in Suite 210. Free parking in the back lot.',
            'Please arrive with hair washed, detangled and blown out. The $50 deposit holds your spot and comes off your total. Reschedule at least 48 hours ahead. No extra guests, please.'],
    )).rows[0].id

    await q(
        `update business_users set business_name = $2, url_name = $3, is_onboarded = true, booking_policies = $4, default_availability = $5,
            plan_type = 'GROWTH', subscription_plan = 'GROWTH', subscription_status = 'complimentary', complimentary_until = null,
            had_trial = true, founding_member = false, early_access = true, waitlist_enabled = true, brand_color = '#B5523B',
            tours_completed = $6, account_settings = $7, sms_enabled = false
         where business_id = $1`,
        [b, NAME, URL_NAME, policyId, availId, toursDone, {
            timezone: ZONE,
            app_reminders: { email_1: true, email_24: true },
            notifications: { email: true, email_1: true, email_24: true },
            business_address: { city: 'Atlanta', state: 'GA', line_1: '725 Ponce de Leon Ave NE', line_2: 'Suite 210', zip_code: '30306', no_address: false },
        }],
    )

    // Add-ons and services.
    const addonIds: string[] = []
    for (const a of ADDONS) {
        addonIds.push((await q('insert into service_addons (business_id, name, price) values ($1, $2, $3) returning id', [b, a.name, a.price])).rows[0].id)
    }

    const services = new Map<string, { row: any; options: StyleOptions | null; def: ServiceDef }>()
    for (const s of SERVICES) {
        let price = s.price, length = s.length, options: StyleOptions | null = null, prep = null
        if (s.template) {
            const applied = applyTemplate(STYLE_TEMPLATES.find(t => t.id === s.template)!)
            options = applied.styleOptions
            prep = applied.prep
            length = applied.baseMinutes
            price = Math.min(...Object.values(options.grid).map(c => c.price))
        }
        const row = (await q(
            `insert into services (name, description, price, length, business, availability, addons, categories, style_options, prep, rebook_weeks, photo_url, "imagePath")
             values ($1, $2, $3, $4, $5, $6, $7::jsonb[], '{}', $8, $9, $10, '', '') returning *`,
            [s.name, s.description, price, length, b, availId, (s.addons ? addonIds : []).map(id => JSON.stringify(id)), options, prep, s.rebookWeeks],
        )).rows[0]
        services.set(s.key, { row, options, def: s })
    }

    /** What a client books: price, minutes and the size/length snapshot. */
    function quote(key: string) {
        const { row, options, def } = services.get(key)!
        if (!options || !def.usual) return { price: Number(row.price), minutes: row.length, selected: null }
        // Mostly their usual, sometimes a size or length either side.
        const sizes = options.sizes, lengths = options.lengths
        const si = Math.max(0, Math.min(sizes.length - 1, sizes.findIndex(x => x.label === def.usual![0]) + (rand() < 0.25 ? pick([-1, 1]) : 0)))
        const li = Math.max(0, Math.min(lengths.length - 1, lengths.findIndex(x => x.label === def.usual![1]) + (rand() < 0.25 ? pick([-1, 1]) : 0)))
        const cell = options.grid[gridKey(sizes[si].id, lengths[li].id)]
        return {
            price: cell.price,
            minutes: row.length + cell.extraMinutes,
            selected: { size: sizes[si], length: lengths[li], hair: options.hair.mode === 'none' ? null : { mode: options.hair.mode, added: false, price: options.hair.price, note: options.hair.note }, priceCents: cell.price, extraMinutes: cell.extraMinutes },
        }
    }

    // Loyalty (by visits) and referrals, before any visit so the triggers count them.
    await q(`insert into loyalty_programs (business_id, enabled, earn_type, visits_required, reward_type, reward_value, reward_expiry_days, rebook_bonus_enabled, rebook_within_days)
             values ($1, true, 'visits', 5, 'amount_off', 2000, 180, true, 35)
             on conflict (business_id) do update set enabled = true, earn_type = 'visits', visits_required = 5, reward_type = 'amount_off', reward_value = 2000,
                reward_expiry_days = 180, rebook_bonus_enabled = true, rebook_within_days = 35`, [b])
    await q(`insert into referral_programs (business_id, enabled, reward_type, reward_value, recipients, reward_expiry_days)
             values ($1, true, 'amount_off', 1000, 'both', 180)
             on conflict (business_id) do update set enabled = true, reward_type = 'amount_off', reward_value = 1000, recipients = 'both', reward_expiry_days = 180`, [b])

    // Clients.
    const clientIds = new Map<string, string>()
    for (const [i, c] of CLIENTS.entries()) {
        const id = (await q(
            `insert into client_users (email, phone_number, first_name, last_name) values ($1, $2, $3, $4) returning client_id`,
            [emailFor(c), phoneFor(i), c.first, c.last],
        )).rows[0].client_id
        clientIds.set(c.first, id)
        // Referred friends join the client list after their referral is attributed (it only counts new clients).
        if (c.referredBy) continue
        await q('insert into business_clients (business, client, banned) values ($1, $2, $3)', [b, id, !!c.banned])
        if (c.banned) await q('insert into banned_clients (business_id, client_id) values ($1, $2)', [b, id])
    }

    // Appointments.
    type Quote = ReturnType<typeof quote>
    interface Appt { client: ClientDef; index: number; key: string; quote: Quote; when: DateTime; status: string; paid: 'full' | 'deposit' | 'none'; cash?: boolean; reason?: string; referral?: boolean }
    const appts: Appt[] = []
    const prefer = (key: string) => (services.get(key)!.row.length >= 300 ? OPEN : pick([9 * 60, 10 * 60, 12 * 60, 14 * 60]))
    /** Quotes the booking once and reserves its time, so the slot matches what's saved. */
    const book = (c: ClientDef, index: number, near: DateTime, forward: boolean, a: Omit<Appt, 'client' | 'index' | 'key' | 'quote' | 'when'>) => {
        const q_ = quote(c.service)
        appts.push({ client: c, index, key: c.service, quote: q_, when: slot(near, q_.minutes, prefer(c.service), forward), ...a })
    }

    for (const [index, c] of CLIENTS.entries()) {
        for (let v = c.visits - 1; v >= 0; v--) {
            const daysAgo = c.lastAgo + v * c.every + (v > 0 ? Math.round((rand() - 0.5) * 6) : 0)
            book(c, index, now.minus({ days: daysAgo }), false, { status: 'COMPLETED', paid: 'full', cash: c.cash ?? rand() < 0.25, referral: !!c.referredBy && v === 0 })
        }
        if (c.next) {
            book(c, index, now.plus({ days: c.next }), true, { status: 'CONFIRMED', paid: 'deposit', referral: !!c.referredBy && c.visits === 0 })
        }
    }
    const extra = (first: string, a: Omit<Appt, 'client' | 'index' | 'key' | 'quote' | 'when'>, near: DateTime, forward = true) => {
        const index = CLIENTS.findIndex(c => c.first === first)
        book(CLIENTS[index], index, near, forward, a)
    }
    extra('Tasha', { status: 'NO_SHOW', paid: 'deposit' }, now.minus({ days: 95 }), false)
    extra('Tasha', { status: 'CANCELLED', paid: 'none', reason: 'Cancelled by client less than 24 hours before' }, now.minus({ days: 50 }), false)
    extra('Kiara', { status: 'CANCELLED', paid: 'none', reason: 'Schedule conflict' }, now.minus({ days: 70 }), false)
    extra('Ebony', { status: 'NO_SHOW', paid: 'deposit' }, now.minus({ days: 120 }), false)
    extra('Maya', { status: 'CANCELLED', paid: 'none', reason: 'Feeling sick' }, now.minus({ days: 20 }), false)
    extra('Renee', { status: 'PENDING', paid: 'none' }, now.plus({ days: 4 }))
    extra('Gabrielle', { status: 'PENDING', paid: 'none' }, now.plus({ days: 6 }))
    extra('Alexis', { status: 'INCOMPLETE', paid: 'deposit' }, now.minus({ days: 2 }), false)

    // Today's schedule, so the dashboard and calendar are never empty in a screenshot.
    for (const [first, start] of [['Ayanna', 9 * 60 + 30], ['Tamara', 12 * 60], ['Bianca', 15 * 60]] as const) {
        const index = CLIENTS.findIndex(c => c.first === first)
        const c = CLIENTS[index]
        const q_ = quote(c.service)
        const today = now.startOf('day')
        const taken = busy.get(today.toISODate()!) ?? []
        taken.push([start, start + q_.minutes])
        busy.set(today.toISODate()!, taken)
        appts.push({ client: c, index, key: c.service, quote: q_, when: today.plus({ minutes: start }), status: 'CONFIRMED', paid: 'deposit' })
    }

    // This month so far: fill the open days with new clients, so the dashboard's
    // "vs last month" (this month to date against all of last month) is up.
    const pastDays: DateTime[] = []
    for (let d = now.startOf('month'); d < now.startOf('day'); d = d.plus({ days: 1 })) if (workday(d)) pastDays.push(d)
    let cursor = 0
    for (const [index, c] of CLIENTS.entries()) {
        if (!c.thisMonth || !pastDays.length) continue
        const q_ = quote(c.service)
        for (let t = 0; t < pastDays.length; t++) {
            const when = slotOn(pastDays[(cursor + t) % pastDays.length], q_.minutes, prefer(c.service))
            if (!when) continue
            appts.push({ client: c, index, key: c.service, quote: q_, when, status: 'COMPLETED', paid: 'full', cash: rand() < 0.25 })
            cursor = (cursor + t + 1) % pastDays.length
            break
        }
    }

    // Then keep last month a little lower than this month so far, by leaving out
    // some of last month's visits from long-time regulars (never a client's latest visit).
    const monthOf = (d: DateTime) => d.toUTC().toFormat('yyyy-MM')
    const thisMonth = monthOf(now), lastMonth = monthOf(now.minus({ months: 1 }))
    const revenueIn = (m: string) => appts.filter(a => a.status === 'COMPLETED' && monthOf(a.when) === m).reduce((s, a) => s + a.quote.price, 0)
    const latest = new Map<string, number>()
    for (const a of appts) if (a.status === 'COMPLETED') latest.set(a.client.first, Math.max(latest.get(a.client.first) ?? 0, a.when.toMillis()))
    const target = revenueIn(thisMonth) * 0.85
    const droppable = appts.filter(a => a.status === 'COMPLETED' && monthOf(a.when) === lastMonth && !a.referral
        && a.client.visits >= 3 && latest.get(a.client.first) !== a.when.toMillis())
    while (revenueIn(lastMonth) > target && droppable.length) {
        appts.splice(appts.indexOf(droppable.shift()!), 1)
    }
    const up = revenueIn(lastMonth) ? Math.round((revenueIn(thisMonth) / revenueIn(lastMonth) - 1) * 100) : 0
    console.log(`Revenue: this month so far $${revenueIn(thisMonth) / 100}, last month $${revenueIn(lastMonth) / 100} (${up >= 0 ? '+' : ''}${up}%).`)
    if (up < 0) console.warn('This month is still behind last month: it is early in the month. Run the script again in a few days.')

    // First-time clients this month who didn't fit (early in the month) aren't kept.
    for (const c of CLIENTS) {
        if (!c.thisMonth || appts.some(a => a.client === c)) continue
        await q('delete from business_clients where business = $1 and client = $2', [b, clientIds.get(c.first)])
        await q('delete from client_users where client_id = $1', [clientIds.get(c.first)])
        clientIds.delete(c.first)
    }

    appts.sort((x, y) => x.when.toMillis() - y.when.toMillis())

    const policyFor = (a: Appt) => (a.status === 'PENDING' ? null : policyId)
    let count = 0
    for (const a of appts) {
        const { row } = services.get(a.key)!
        const q_ = a.quote
        const end = a.when.plus({ minutes: q_.minutes })
        const tip = a.status === 'COMPLETED' && !a.cash ? Math.round(q_.price * pick([0, 0.15, 0.18, 0.2, 0.2, 0.25]) / 100) * 100 : 0
        const depositPaid = a.paid !== 'none'
        const paidAmount = a.paid === 'full' ? q_.price : a.paid === 'deposit' ? DEPOSIT : 0
        // As in the app: with the deposit coming off the total, paying it takes it off amount_due.
        const amountDue = depositPaid ? q_.price - DEPOSIT : q_.price
        const serviceData = { ...row, created_at: row.created_at, updated_at: row.updated_at }
        const finalStatus = a.referral && a.status === 'COMPLETED' ? 'CONFIRMED' : a.status
        const created = a.status === 'PENDING' ? now.minus({ hours: pick([2, 5, 9]) }) : a.when.minus({ days: pick([3, 7, 10, 14, 21]) })
        const inserted = await q(
            `insert into appointments (business, client, client_metadata, status, service_data, start, "end", require_deposit, paid_deposit, deposit_price,
                amount_due, service_paid, service_paid_type, paid_amount, tip_cents, substraction, policy_id, selected_options, selected_addons, reminder_ids,
                cancellation_reason, refund_status, discount_cents, late_fee_cents, reschedules, rebook_nudged_at, acknowledged_at, created_at, updated_at,
                service_charge_id, payment_link_id, deposit_charge_id)
             values ($1, $2, $3, $4::status, $5, $6, $7, true, $8, $9, $10, $11, $12, $13, $14, true, $15, $16, '{}', $17,
                $18, 'NONE', 0, 0, 0, $19, $20, $21, $21, '', '', '')
             returning id`,
            [b, clientIds.get(a.client.first), {
                email: emailFor(a.client), firstName: a.client.first, lastName: a.client.last, phoneNumber: phoneFor(a.index), smsConsent: rand() < 0.6,
            }, finalStatus, serviceData, a.when.toUTC().toISO(), end.toUTC().toISO(),
                depositPaid, DEPOSIT, amountDue, a.paid === 'full', a.paid === 'full' ? (a.cash ? 'CASH' : 'PLATFORM') : null, paidAmount, tip,
                policyFor(a), q_.selected, { client: '', business: '', paymentCheck: '' },
                a.reason ? [a.reason] : null,
                a.status === 'COMPLETED' || end < now ? end.toUTC().toISO() : null,
                a.when < now ? end.toUTC().toISO() : null,
                created.toUTC().toISO()],
        )
        count++
        if (!a.referral) continue

        // A friend's first visit through a referral link: attributed by the
        // database's own rules, then completed so the referrer earns their reward.
        const apptId = inserted.rows[0].id
        const referrer = clientIds.get(a.client.referredBy!)!
        const code = (await q('select code from public.referral_code_for($1, $2)', [b, referrer])).rows[0].code
        const result = (await q('select public.referral_attribute($1, $2) r', [apptId, code])).rows[0].r
        if (result?.status !== 'attributed') console.warn(`Referral for ${a.client.first} not attributed:`, result)
        await q('insert into business_clients (business, client, banned) values ($1, $2, false)', [b, clientIds.get(a.client.first)])
        await q('update referrals set created_at = $2 where appointment_id = $1', [apptId, created.toUTC().toISO()])
        if (a.status === 'COMPLETED') {
            // They paid the total after the friend discount (attribution took it off amount_due,
            // which is already net of the deposit they paid).
            await q('update appointments set paid_amount = amount_due + case when paid_deposit then deposit_price else 0 end where id = $1', [apptId])
            await q(`update appointments set status = 'COMPLETED' where id = $1`, [apptId])
            await q('update referrals set completed_at = $2 where appointment_id = $1', [apptId, end.toUTC().toISO()])
        }
    }

    // Every client gets a referral link (Clients page "copy link").
    for (const id of clientIds.values()) await q('select public.referral_code_for($1, $2)', [b, id])

    // The database records loyalty visits as the seed completes appointments, so they'd all be dated
    // today; date each one to its appointment (Rewards shows "last visit" from these).
    await q(`update loyalty_ledger l set created_at = a."end" from appointments a
             where l.appointment_id = a.id and l.business_id = $1`, [b])

    // One loyalty reward already used, so "redeemed" shows up in the stats.
    await q(`update loyalty_rewards set status = 'used', used_at = now() - interval '12 days', used_amount_cents = value
             where id = (select id from loyalty_rewards where business_id = $1 and source = 'program' order by issued_at limit 1)`, [b])

    // Mark every seeded email as already sent, so nothing goes out to the example.com addresses.
    await q('update loyalty_ledger set notified_at = now() where business_id = $1', [b])
    await q('update referral_rewards set notified_at = now() where business_id = $1', [b])

    for (const r of REVIEWS) {
        await q('insert into reviews (business_id, name, rating, details) values ($1, $2, $3, $4)', [b, r.name, r.rating, r.details])
    }

    const stats = (await q(`select
        (select count(*) from appointments where business = $1) appointments,
        (select count(*) from loyalty_rewards where business_id = $1) loyalty_rewards,
        (select count(*) from referrals where business_id = $1) referrals,
        (select count(*) from referral_rewards where business_id = $1 and status = 'available') referral_rewards_available`, [b])).rows[0]
    console.log(`Seeded ${clientIds.size} clients, ${SERVICES.length} services, ${count} appointments.`, stats)
}

main().catch(async err => {
    console.error(err)
    await db.end().catch(() => {})
    process.exit(1)
})
