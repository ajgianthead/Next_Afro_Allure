import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/lib/siteUrl'
import { PRIVATE_BUSINESS_PATHS, PRIVATE_PATH_PREFIXES } from '@/lib/seo/privatePaths'

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/', disallow: [...PRIVATE_PATH_PREFIXES, ...PRIVATE_BUSINESS_PATHS] },
        sitemap: absoluteUrl('/sitemap.xml'),
    }
}
