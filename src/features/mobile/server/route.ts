// Wraps every companion app route: checks the sign-in, loads the caller's own
// business, runs each money or booking request once, and answers in one shape:
//   { data } or { error: { code, message } }

import { NextResponse } from 'next/server'
import { bearerToken } from '@/app/utils/supabase/bearer'
import { createClient } from '@/app/utils/supabase/server'
import { createAdminClient } from '@/app/utils/supabase/admin'
import type { Database } from '../../../../lib/database.types'

export type OwnBusiness = Database['public']['Tables']['business_users']['Row']
type Supabase = Awaited<ReturnType<typeof createClient>>

export interface MobileContext {
    req: Request
    supabase: Supabase
    user: { id: string; email: string | null }
    /** The signed-in owner's business. Everything a route reads or changes must belong to it. */
    business: OwnBusiness
    /** The JSON body ({} when there's none). */
    body: Record<string, any>
}

/** An answer the app shows to the person as it is. */
export class MobileError extends Error {
    constructor(message: string, readonly status = 422, readonly code = 'invalid') { super(message) }
}

export const notFound = (what: string) => new MobileError(`${what} not found.`, 404, 'not_found')

const SOMETHING_WRONG = 'Something went wrong. Please try again.'
const KEY = /^[A-Za-z0-9-]{16,64}$/
/** A request still marked as running after this long was cut off. */
const STUCK_MS = 2 * 60_000

type Answer = { status: number; body: Record<string, any> }

const fail = (status: number, code: string, message: string): Answer => ({ status, body: { error: { code, message } } })

async function answer(work: () => Promise<unknown>): Promise<Answer> {
    try {
        return { status: 200, body: { data: (await work()) ?? null } }
    } catch (err) {
        if (err instanceof MobileError) return fail(err.status, err.code, err.message)
        console.error('[mobile]', err)
        return fail(500, 'server', SOMETHING_WRONG)
    }
}

/**
 * Runs `work` the first time a one-time id is seen. The same id again gets the
 * first answer back instead of doing it twice.
 */
async function once(businessId: string, key: string | null, request: string, work: () => Promise<Answer>): Promise<Answer> {
    if (!key || !KEY.test(key)) return fail(400, 'missing_key', SOMETHING_WRONG)
    const table = () => createAdminClient().from('mobile_requests')
    const claim = () => table().insert({ business_id: businessId, key, request })

    const { error } = await claim()
    if (error && error.code !== '23505') {
        console.error('[mobile] could not record the request:', error.message)
        return fail(503, 'unavailable', SOMETHING_WRONG)
    }
    if (error) {
        const { data: first } = await table().select('request, status, response, created_at').eq('business_id', businessId).eq('key', key).maybeSingle()
        if (!first || first.request !== request) return fail(409, 'key_reused', SOMETHING_WRONG)
        if (first.status) return { status: first.status, body: first.response as Record<string, any> }
        // Never run it again by itself: the first try may have gone through before it was cut off.
        return Date.now() - Date.parse(first.created_at) > STUCK_MS
            ? fail(409, 'unknown', 'We couldn’t tell if that went through. Refresh and check before trying again.')
            : fail(409, 'in_progress', 'Still working on it. Give it a moment.')
    }

    const result = await work()
    const { error: saveError } = await table().update({ status: result.status, response: result.body }).eq('business_id', businessId).eq('key', key)
    if (saveError) console.error('[mobile] could not save the answer:', saveError.message)
    await table().delete().eq('business_id', businessId).lt('created_at', new Date(Date.now() - 86_400_000).toISOString())
    return result
}

/**
 * A route handler for the app. `onceOnly` is for requests that must never
 * happen twice; the app sends a fresh Idempotency-Key with each.
 */
export function mobileRoute<P extends Record<string, string> = Record<string, never>>(
    handler: (ctx: MobileContext, params: P) => Promise<unknown>,
    opts: { onceOnly?: boolean | ((params: P) => boolean) } = {},
) {
    return async (req: Request, { params }: { params: Promise<P> }): Promise<NextResponse> => {
        const send = (a: Answer) => NextResponse.json(a.body, { status: a.status, headers: { 'Cache-Control': 'no-store' } })
        const signedOut = () => send(fail(401, 'signed_out', 'Please sign in again.'))
        // The app's token only. Website cookies don't work here, so no other site can use them.
        if (!bearerToken(req.headers.get('authorization'))) return signedOut()
        try {
            const supabase = await createClient()
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return signedOut()
            const { data: business, error } = await supabase.from('business_users').select('*').eq('user_id', user.id).maybeSingle()
            if (error) throw new Error(error.message)
            if (!business) return send(fail(403, 'no_business', 'No business account found for this email.'))

            const path = await params
            const body = req.method === 'GET' ? {} : await req.json().catch(() => ({}))
            const ctx: MobileContext = { req, supabase, user: { id: user.id, email: user.email ?? null }, business, body: body && typeof body === 'object' ? body : {} }
            const work = () => answer(() => handler(ctx, path))
            const guarded = typeof opts.onceOnly === 'function' ? opts.onceOnly(path) : !!opts.onceOnly
            return send(guarded
                ? await once(business.business_id, req.headers.get('idempotency-key'), `${req.method} ${new URL(req.url).pathname}`, work)
                : await work())
        } catch (err) {
            console.error('[mobile]', err)
            return send(fail(500, 'server', SOMETHING_WRONG))
        }
    }
}

/** Unwraps the { ok, data | error } the dashboard's actions return. */
export function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
    if (!result.ok) throw new MobileError(result.error)
    return result.data
}
