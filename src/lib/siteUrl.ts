/**
 * The app's public origin, from NEXT_PUBLIC_BASE_URL (no trailing slash).
 * Vercel sets it per environment; at the domain cutover only the variable
 * changes. Falls back to localhost so local dev and tests work without it.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')

/** Absolute URL for a path on the app domain: absoluteUrl('/pricing'). */
export function absoluteUrl(path: string = '/'): string {
    return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

/** The site's host without the protocol, for copy ("afroallure.co/privacy"). */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '')
