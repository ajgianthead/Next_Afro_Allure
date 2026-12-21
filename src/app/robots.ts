import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { absoluteUrl } from '@/lib/siteUrl'
import { businessSubdomainFromHost } from '@/lib/businessHost'
import { bookingUrl } from '@/lib/bookingUrl'
import { PRIVATE_BUSINESS_PATHS, PRIVATE_PATH_PREFIXES } from '@/lib/seo/privatePaths'

/** Pages on a stylist's own site that are one-off or private. */
export const STYLIST_PRIVATE_PATHS = ['/book/complete', '/refer/', '/api/'] as const

/**
 * Each host gets its own robots.txt: the app domain lists its private areas
 * and its sitemap; a stylist's subdomain (kayla.afroallure.co) points at that
 * subdomain's own sitemap.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
    const sub = businessSubdomainFromHost((await headers()).get('host'))
    if (sub) {
        return {
            rules: { userAgent: '*', allow: '/', disallow: [...STYLIST_PRIVATE_PATHS] },
            sitemap: bookingUrl(sub, '/sitemap.xml'),
        }
    }
    return {
        rules: { userAgent: '*', allow: '/', disallow: [...PRIVATE_PATH_PREFIXES, ...PRIVATE_BUSINESS_PATHS] },
        sitemap: absoluteUrl('/sitemap.xml'),
    }
}
