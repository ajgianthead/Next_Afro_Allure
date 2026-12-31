import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { absoluteUrl } from '@/lib/siteUrl'
import { bookingUrl } from '@/lib/bookingUrl'
import { businessSubdomainFromHost } from '@/lib/businessHost'
import { FEATURES } from '@/features/marketing/features'
import { ALL_SPECIALTIES } from '@/features/marketing/specialties'
import { listIndexableStylists, loadStylistProfile } from '@/features/stylistSeo/load'
import { isThin } from '@/features/stylistSeo/profile'

/** Public marketing and policy pages on the app domain. */
export const SITEMAP_PATHS: { path: string; priority: number }[] = [
    { path: '/', priority: 1 },
    { path: '/for-businesses', priority: 0.9 },
    { path: '/pricing', priority: 0.9 },
    { path: '/free-booking', priority: 0.8 },
    ...Object.keys(FEATURES).map(slug => ({ path: `/features/${slug}`, priority: 0.8 })),
    ...Object.keys(ALL_SPECIALTIES).map(slug => ({ path: `/for/${slug}`, priority: 0.8 })),
    { path: '/dm-booking', priority: 0.6 },
    { path: '/dm-booking/how-it-works', priority: 0.5 },
    { path: '/support', priority: 0.3 },
    ...['/privacy', '/terms', '/refunds', '/sms', '/cookies', '/beta-agreement', '/data-deletion'].map(path => ({ path, priority: 0.2 })),
]

/**
 * One sitemap per host. A stylist's subdomain lists its own home page (when
 * the site is published and not thin). The app domain lists the marketing
 * pages plus every indexable stylist site: nothing on afroallure.co links to
 * stylist sites, so this is how search engines find them. Cross-host URLs are
 * fine there once the Search Console Domain property covers *.afroallure.co.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const sub = businessSubdomainFromHost((await headers()).get('host'))
    if (sub) {
        const profile = await loadStylistProfile(sub)
        return profile && profile.published && !isThin(profile) ? [{ url: bookingUrl(profile.urlName), changeFrequency: 'weekly', priority: 1 }] : []
    }
    const stylists = await listIndexableStylists()
    return [
        ...SITEMAP_PATHS.map(({ path, priority }) => ({ url: absoluteUrl(path), changeFrequency: 'monthly' as const, priority })),
        ...stylists.map(p => ({ url: bookingUrl(p.urlName), changeFrequency: 'weekly' as const, priority: 0.5 })),
    ]
}
