/**
 * The move from beta.afroallure.co to afroallure.co: permanent redirects
 * from the old app host (beta.) and from www. to the app's address
 * (NEXT_PUBLIC_BASE_URL), keeping the path and query string.
 *
 * Off unless CANONICAL_HOST_REDIRECT=on, so deploying this changes nothing
 * until the manual cutover steps are done (docs/domain-migration.md).
 *
 * Never redirected:
 * - /api/webhook/*: Stripe doesn't follow redirects, so a webhook still
 *   pointing at beta keeps working.
 * - /.well-known/*: Apple Pay and other domain checks don't follow them either.
 * - Anything but GET and HEAD: a 301 turns a POST into a GET, which would
 *   break a form or server action posted from a page opened before the move.
 *   Those keep being served on the old host.
 */
export function canonicalHostRedirect(req: {
    host: string
    pathname: string
    search: string
    method: string
    /** CANONICAL_HOST_REDIRECT */
    flag: string | undefined
    /** NEXT_PUBLIC_BASE_URL: where the app lives (https://afroallure.co after the move) */
    appOrigin: string | undefined
    /** NEXT_PUBLIC_BOOKING_ROOT_DOMAIN: afroallure.co */
    root: string | undefined
}): string | null {
    if (req.flag !== 'on' || !req.appOrigin || !req.root) return null
    if (req.method !== 'GET' && req.method !== 'HEAD') return null
    if (/^\/(api\/webhook|\.well-known)(\/|$)/.test(req.pathname)) return null

    const root = req.root.toLowerCase()
    const host = req.host.toLowerCase().replace(/:\d+$/, '')
    const from = new Set([`beta.${root}`, `www.${root}`])
    if (!from.has(host)) return null

    let target: URL
    try { target = new URL(req.appOrigin) } catch { return null }
    // Only once NEXT_PUBLIC_BASE_URL has moved off the old hosts: never a loop.
    if (from.has(target.hostname.toLowerCase()) || target.hostname.toLowerCase() === host) return null

    return `${target.origin}${req.pathname}${req.search}`
}
