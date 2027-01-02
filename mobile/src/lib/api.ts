import { SITE } from './config'
import { supabase } from './supabase'

/** `offline` and `server` mean we don't know whether a change went through. */
export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status = 0) { super(message) }
}

const TIMEOUT_MS = 25_000
/** With no connection, renewing an old sign-in can keep trying for half a minute. Nobody should wait that long to see they're offline. */
const SIGN_IN_MS = 10_000
const OFFLINE = 'Couldn’t reach AfroAllure. Check your connection and try again.'

const currentSession = () => new Promise<Awaited<ReturnType<typeof supabase.auth.getSession>>>((resolve, reject) => {
  const timer = setTimeout(() => reject(new ApiError(OFFLINE, 'offline')), SIGN_IN_MS)
  supabase.auth.getSession().then(resolve, () => reject(new ApiError(OFFLINE, 'offline'))).finally(() => clearTimeout(timer))
})

async function call(path: string, init: RequestInit, token: string) {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${SITE}/api/mobile/v1${path}`, {
      ...init, signal: stop.signal, headers: { ...init.headers, Authorization: `Bearer ${token}` },
    })
    const body = await res.json().catch(() => null)
    if (res.ok && body && 'data' in body) return body.data
    if (body?.error) throw new ApiError(body.error.message, body.error.code, res.status)
    throw new ApiError('AfroAllure isn’t answering right now. Try again in a minute.', 'server', res.status)
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(OFFLINE, 'offline')
  } finally {
    clearTimeout(timer)
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data: { session }, error } = await currentSession()
  // A failed refresh without a connection isn't a sign-out.
  if (!session) throw new ApiError(error ? OFFLINE : 'Please sign in again.', error ? 'offline' : 'signed_out', error ? 0 : 401)
  try {
    return await call(path, init, session.access_token)
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'signed_out') throw e
    // The sign-in may only have run out: renew it once before giving up.
    const { data } = await supabase.auth.refreshSession()
    if (data.session) return call(path, init, data.session.access_token)
    await supabase.auth.signOut({ scope: 'local' })
    throw e
  }
}

export const get = <T>(path: string) => request<T>(path)

/** `key` is the same for every try of one change, so the website does it once however often it's sent. */
export const post = <T>(path: string, body: unknown, key: string) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}), headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key } })
