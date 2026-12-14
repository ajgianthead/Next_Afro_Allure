import { headers } from 'next/headers'

/**
 * This site's origin for links that must come back here (Stripe onboarding
 * return URLs). NEXT_PUBLIC_BASE_URL when it's set; on deployments without it
 * (Vercel previews) the host the request came in on, so the link returns to
 * the same preview instead of "undefined/...".
 */
export async function appOrigin(): Promise<string> {
    const configured = process.env.NEXT_PUBLIC_BASE_URL
    if (configured) return configured.replace(/\/$/, '')
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host')
    if (!host) return ''
    const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
    return `${proto}://${host}`
}
