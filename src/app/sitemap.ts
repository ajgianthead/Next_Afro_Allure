import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/lib/siteUrl'
import { FEATURES } from '@/features/marketing/features'
import { ALL_SPECIALTIES } from '@/features/marketing/specialties'

/** Public marketing and policy pages on the app domain. */
export const SITEMAP_PATHS: { path: string; priority: number }[] = [
    { path: '/', priority: 1 },
    { path: '/for-businesses', priority: 0.9 },
    { path: '/pricing', priority: 0.9 },
    ...Object.keys(FEATURES).map(slug => ({ path: `/features/${slug}`, priority: 0.8 })),
    ...Object.keys(ALL_SPECIALTIES).map(slug => ({ path: `/for/${slug}`, priority: 0.8 })),
    { path: '/dm-booking', priority: 0.6 },
    { path: '/dm-booking/how-it-works', priority: 0.5 },
    { path: '/support', priority: 0.3 },
    ...['/privacy', '/terms', '/refunds', '/cookies', '/beta-agreement', '/data-deletion'].map(path => ({ path, priority: 0.2 })),
]

export default function sitemap(): MetadataRoute.Sitemap {
    return SITEMAP_PATHS.map(({ path, priority }) => ({ url: absoluteUrl(path), changeFrequency: 'monthly', priority }))
}
