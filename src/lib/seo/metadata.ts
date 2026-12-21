import type { Metadata } from 'next'

/** Appended to every page title by the root layout's title template. */
export const SITE_NAME = 'AfroAllure'
export const TITLE_SUFFIX = ` | ${SITE_NAME}`
/** Longest a full title (suffix included) or a description should be. */
export const MAX_TITLE_LENGTH = 60
export const MAX_DESCRIPTION_LENGTH = 155

export const DEFAULT_DESCRIPTION =
    'Find and book Black beauty professionals, and give stylists online booking, deposits and their own booking site. Stylists start free.'

export const DEFAULT_OG_IMAGE = {
    url: '/og/default.png',
    width: 1200,
    height: 630,
    alt: 'AfroAllure: booking built for Black beauty professionals',
}

/** Pages search engines must not index: robots meta for metadata objects. */
export const NOINDEX: Metadata['robots'] = { index: false, follow: false }

interface PageMeta {
    /** Without the " | AfroAllure" suffix; the root layout's template adds it. */
    title: string
    description: string
    /** Path on the app domain, e.g. "/pricing". Used for the canonical and og:url. */
    path: string
    /** Use the title as-is, with no suffix (the home page). */
    absoluteTitle?: boolean
    image?: { url: string; width?: number; height?: number; alt?: string }
    noindex?: boolean
}

/**
 * Metadata for a public page: title, description, self-canonical, and full
 * Open Graph and Twitter cards. A page that sets `openGraph` replaces the
 * layout's whole openGraph object, so every page builds it here in full.
 */
export function pageMetadata({ title, description, path, absoluteTitle, image, noindex }: PageMeta): Metadata {
    const fullTitle = absoluteTitle ? title : `${title}${TITLE_SUFFIX}`
    const images = [image ?? DEFAULT_OG_IMAGE]
    return {
        title: absoluteTitle ? { absolute: title } : title,
        description,
        alternates: { canonical: path },
        openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_US', title: fullTitle, description, url: path, images },
        twitter: { card: 'summary_large_image', title: fullTitle, description, images: images.map(i => i.url) },
        ...(noindex ? { robots: NOINDEX } : {}),
    }
}
