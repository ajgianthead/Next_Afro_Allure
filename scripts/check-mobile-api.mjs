// Companion app routes check — DEV DATABASE ONLY, against a running dev server.
//
// Makes two throwaway businesses (one Starter, one Growth), signs in to each
// the way the app does, and checks that each sees and changes only its own
// data, that a double tap books once, and that changes reach the database.
// Deletes both after. Emails go to Resend's test inbox.
//
//   npm run dev                         (in another window)
//   node scripts/check-mobile-api.mjs   [http://localhost:3000]

import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const DEV_REF = 'jdhvgwerexngonfufcbl'
const API = `${process.argv[2] ?? 'http://localhost:3000'}/api/mobile/v1`
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).flatMap(l => { const m = l.match(/^([A-Z_]+)=(.*)$/); return m ? [[m[1], m[2].replace(/^"|"$/g, '')]] : [] }))
if (new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split('.')[0] !== DEV_REF) {
    console.error(`Refusing to run: .env.local is not the dev project (${DEV_REF}).`)
    process.exit(1)
}
const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_ROLE_SECRET_KEY, opts)

let failures = 0
const check = (label, ok, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || detail === undefined ? '' : `  (${JSON.stringify(detail).slice(0, 300)})`}`); if (!ok) failures++ }
const must = r => { if (r.error || !r.data) throw new Error(r.error?.message ?? 'no row'); return r.data }

const stamp = Date.now()
const made = { users: [], businesses: [], clients: [] }
const at = (days, hours = 0) => new Date(Math.ceil(stamp / 36e5) * 36e5 + days * 864e5 + hours * 36e5).toISOString()

async function makeBusiness(tag, fields) {
    const email = `delivered+app-${tag}-${stamp}@resend.dev`
    const password = `App-${stamp}-${tag}!x`
    const user = must(await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { account_type: 'business' } })).user
    made.users.push(user.id)
    const biz = must(await admin.from('business_users').insert({
        business_name: `App Test ${tag}`, user_id: user.id, email, stripe_acc_id: `acct_apptest_${tag}`, default_availability: '',
        url_name: `app-test-${tag}-${stamp}`, account_settings: { timezone: 'America/New_York' }, ...fields,
    }).select().single())
    made.businesses.push(biz.business_id)
    const av = must(await admin.from('availabilities').insert({ business_id: biz.business_id, availability_data: {} }).select().single())
    const svc = must(await admin.from('services').insert({ name: `Braids ${tag}`, price: 5000, length: 60, business: biz.business_id, description: '', availability: av.id }).select().single())
    const contact = { first_name: 'Private', last_name: tag, email: `delivered+client-${tag}-${stamp}@resend.dev`, phone_number: `555${tag}${stamp}` }
    const client = must(await admin.from('client_users').insert(contact).select().single())
    made.clients.push(client.client_id)
    must(await admin.from('business_clients').insert({ business: biz.business_id, client: client.client_id, banned: false }).select().single())
    const appt = must(await admin.from('appointments').insert({
        business: biz.business_id, start: at(1), end: at(1, 1), status: 'CONFIRMED', service_data: svc, require_deposit: false, paid_deposit: false, reschedules: 1, selected_addons: [], amount_due: 5000,
        client_metadata: { firstName: 'Private', lastName: tag, email: contact.email, phoneNumber: contact.phone_number },
    }).select().single())
    const session = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, opts)
    const token = must(await session.auth.signInWithPassword({ email, password })).session.access_token
    return { id: biz.business_id, token, svc: svc.id, client: client.client_id, appt: appt.id }
}

async function api(who, method, path, body, key = randomUUID()) {
    const res = await fetch(API + path, {
        method, body: body === undefined ? undefined : JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${who.token}` } : {}), ...(method === 'POST' ? { 'Idempotency-Key': key } : {}) },
    })
    return { status: res.status, ...(await res.json().catch(() => ({}))) }
}

try {
    const [A, B] = await Promise.all([
        makeBusiness('a', { plan_type: 'STARTER' }),
        makeBusiness('b', { plan_type: 'GROWTH', completed_stripe_onboarding: true }),
    ])
    for (const b of [A, B]) must(await admin.from('business_policies').insert({
        business: b.id, deposit: { enabled: false, settings: { type: 'percent', value: 20, subtraction: true } }, late_fee: { enabled: false }, no_show: { enabled: false, level: 1 },
    }).select().single())

    let r = await api(null, 'GET', '/me')
    check('nobody signed in is refused', r.status === 401, r)
    r = await api({ token: 'aaa.bbb.ccc' }, 'GET', '/me')
    check('a made-up token is refused', r.status === 401, r)

    const [meA, meB] = [await api(A, 'GET', '/me'), await api(B, 'GET', '/me')]
    check('Starter gets its own account, without the paid features', meA.data?.business.id === A.id && !meA.data.features.analytics && !meA.data.features.payments, meA)
    check('Growth gets its own account, with them', meB.data?.business.id === B.id && meB.data.features.analytics && meB.data.features.payments, meB)

    const span = `/appointments?from=${at(0)}&to=${at(10)}`
    r = await api(A, 'GET', span)
    check('lists only its own appointments', r.data?.length === 1 && r.data[0].id === A.appt, r)
    check('the list has no contact details', !JSON.stringify(r).includes('@'), r)
    r = await api(A, 'GET', '/clients')
    check('lists only its own clients', r.data?.length === 1 && r.data[0].id === A.client, r)
    r = await api(A, 'GET', `/clients/${A.client}`)
    check('a client shows past visits', r.data?.appointments?.length === 1, r)
    r = await api(A, 'GET', '/services')
    check('lists only its own services', r.data?.length === 1 && r.data[0].id === A.svc, r)

    for (const [method, path] of [['GET', `/appointments/${B.appt}`], ['GET', `/clients/${B.client}`], ['GET', `/appointments/${B.appt}/payment-qr`], ['GET', `/appointments/${B.appt}/refund`],
        ...['cancel', 'complete', 'reschedule', 'refund', 'payment-link', 'deposit-paid'].map(a => ['POST', `/appointments/${B.appt}/${a}`])]) {
        r = await api(A, method, path, method === 'POST' ? {} : undefined)
        check(`another business's: ${method} ${path.replace(/[0-9a-f-]{36}/, ':id')} is not found`, r.status === 404, r)
    }

    const booking = { serviceId: A.svc, start: at(2), end: at(2, 1), client: { firstName: 'New', lastName: 'Client', email: `delivered+new-${stamp}@resend.dev`, phone: `556${stamp}` } }
    r = await api(A, 'POST', '/appointments', { ...booking, serviceId: B.svc })
    check('can’t book another business’s service', r.status === 422, r)
    const key = randomUUID()
    const taps = await Promise.all([api(A, 'POST', '/appointments', booking, key), api(A, 'POST', '/appointments', booking, key)])
    const again = await api(A, 'POST', '/appointments', booking, key)
    const { count } = await admin.from('appointments').select('*', { count: 'exact', head: true }).eq('business', A.id).eq('start', at(2))
    const id = again.data?.id
    check('a double tap books once', count === 1 && taps.filter(t => t.status === 200).length >= 1 && !!id, { count, taps, again })
    r = await api(A, 'POST', '/appointments', booking)
    check('a taken time is refused in plain words', r.status === 422 && /conflict/.test(r.error?.message), r)

    r = await api(A, 'POST', `/appointments/${id}/complete`, {})
    check('can’t complete one that isn’t confirmed', r.status === 409, r)
    r = await api(A, 'POST', `/appointments/${id}/confirm`, {})
    check('confirm', r.data?.status === 'CONFIRMED', r)
    r = await api(A, 'POST', `/appointments/${id}/reschedule`, { start: at(3), end: at(3, 1) })
    check('reschedule', Date.parse(r.data?.start) === Date.parse(at(3)), r)
    r = await api(A, 'POST', `/appointments/${id}/complete`, {})
    check('complete', r.data?.status === 'COMPLETED' && r.data.paid, r)
    r = await api(A, 'POST', '/appointments', { ...booking, start: at(4), end: at(4, 1) })
    const dep = r.data?.id
    r = await api(A, 'POST', `/appointments/${dep}/deposit-paid`, { amountCents: 5000 })
    check('a deposit can’t be the whole price', r.status === 422 && /whole appointment/.test(r.error?.message), r)
    r = await api(A, 'POST', `/appointments/${dep}/deposit-paid`, { amountCents: 2000 })
    check('marking a deposit paid lowers what’s left and confirms it', r.data?.status === 'CONFIRMED' && r.data.balanceCents === 3000 && r.data.depositPaid && r.data.paidCents === 2000, r)
    r = await api(A, 'POST', `/appointments/${dep}/deposit-paid`, { amountCents: 2000 })
    check('it can’t be marked twice', r.status === 409, r)
    r = await api(A, 'POST', `/appointments/${dep}/complete`, {})
    check('completing it adds the rest', r.data?.paidCents === 5000 && r.data.balanceCents === 0, r)

    r = await api(A, 'POST', `/appointments/${A.appt}/cancel`, {})
    check('cancel', r.data?.status === 'CANCELLED', r)
    const { data: rows } = await admin.from('appointments').select('id, status').eq('business', A.id)
    check('the database has the same result', rows.find(x => x.id === id)?.status === 'COMPLETED' && rows.find(x => x.id === A.appt)?.status === 'CANCELLED', rows)

    r = await api(B, 'GET', `/appointments/${B.appt}/payment-qr`)
    check('payment QR', r.data?.paid === false && r.data.amountCents === 5000, r)
    await admin.from('business_users').update({ account_settings: { timezone: 'America/New_York', end_of_appointment_pay: false } }).eq('business_id', B.id)
    r = await api(B, 'GET', `/appointments/${B.appt}`)
    check('End of appointment pay off hides the link and QR', r.data && !r.data.actions.some(a => a.startsWith('payment-')), r)
    r = await api(B, 'GET', `/appointments/${B.appt}/payment-qr`)
    check('and the QR is refused', r.status === 422, r)
    r = await api(B, 'POST', `/appointments/${B.appt}/payment-link`, {})
    check('and the link isn’t sent', r.status === 409, r)
    const { data: own } = await admin.from('appointments').select('status').eq('id', B.appt).single()
    check('the other business’s appointment never changed', own.status === 'CONFIRMED', own)
} catch (err) {
    check('the check ran to the end', false, err.message)
} finally {
    const clients = must(await admin.from('client_users').select('client_id').eq('email', `delivered+new-${stamp}@resend.dev`))
    for (const id of made.businesses) {
        for (const [t, col] of [['notifications', 'business_id'], ['business_clients', 'business'], ['appointments', 'business'], ['services', 'business'], ['business_policies', 'business'], ['availabilities', 'business_id'], ['business_users', 'business_id']]) {
            const { error } = await admin.from(t).delete().eq(col, id)
            if (error) console.log(`cleanup ${t}:`, error.message)
        }
    }
    for (const c of [...made.clients, ...clients.map(x => x.client_id)]) await admin.from('client_users').delete().eq('client_id', c)
    for (const u of made.users) await admin.auth.admin.deleteUser(u)
}
console.log(failures ? `\n${failures} FAILED` : '\nAll passed')
process.exit(failures ? 1 : 0)
