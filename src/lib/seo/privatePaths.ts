/**
 * App pages search engines must stay out of: signed-in areas, sign-in and
 * account flows, payment and appointment pages (their URLs hold ids), and
 * one-off links from emails and texts. app/robots.ts disallows them, and
 * next.config.mjs sends X-Robots-Tag: noindex on them (NOINDEX_SOURCES there;
 * a test keeps the two lists in step).
 */
export const PRIVATE_PATH_PREFIXES = [
    '/dashboard', '/admin', '/api',
    '/login', '/register', '/forgot-password', '/set-password', '/auth',
    '/onboarding', '/subscriptionResult',
    '/appointment', '/p/',
    '/unsubscribe', '/unsubscribed',
    '/builder-preview',
    // Prospect sites (made before the owner has an account) and their claim pages.
    '/preview/', '/claim/',
] as const

/** Business-site pages that are private or one-off. Their pages also set noindex metadata, which holds on any host. */
export const PRIVATE_BUSINESS_PATHS = ['/business/*/edit', '/business/*/book/complete', '/business/*/refer/'] as const
