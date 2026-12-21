
import React from 'react'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { businessSitePath } from '@/lib/businessHost'
import { fetchBusinessData } from './data';
import { PostgrestError } from '@supabase/supabase-js';
import { PuckRenderer } from './puckRenderer';
import { buildGoogleFontsUrl, extractFontsFromPuckData, normalizeFont } from '@lib/extractFonts';
import { RuntimeFontLoader } from './runtimeFontLoader';
import { Button } from '@/components/ui/button';
import { SectionsRenderer } from './sectionsRenderer';
import type { Metadata } from 'next';
import { parseSiteData } from '@/features/siteBuilder/siteData';
import { loadStylistProfile } from '@/features/stylistSeo/load';
import { localBusinessLd, stylistMetadata } from '@/features/stylistSeo/metadata';
import { JsonLd } from '@/lib/seo/jsonLd';
import { bookingUrl } from '@/lib/bookingUrl';
import { loadSiteInfo } from '@/features/siteBuilder/server/loadSite';
import { BuilderPage } from '@/features/builder/render/BuilderPage';
import { loadBuilderExtras } from '@/features/builder/server/loadExtras';
import { sanitizePage } from '@/features/builder/page';
import { effectivePlanType } from '@/lib/beta';
import { BookingByAfroAllure } from '@/components/BookingByAfroAllure';

interface PageProps {
    params: {
        businessName: string;
    };
}

/** Title, description, canonical and preview image, from what the stylist entered (see features/stylistSeo). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { businessName } = await params
    const profile = await loadStylistProfile(decodeURIComponent(businessName))
    if (!profile) return {}
    const metadata = stylistMetadata(profile, bookingUrl(profile.urlName))
    // An unpublished site only points clients to booking: out of search results, links followed.
    return profile.published ? metadata : { ...metadata, robots: { index: false, follow: true } }
}

export default async function Page({ params }: PageProps) {

    const { businessName } = await params;
    const result = await fetchBusinessData(businessName);

    if (result instanceof PostgrestError) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="text-muted-foreground">This page could not be loaded.</p>
            </div>
        )
    }

    // Keep visitors on the host they came in on (kayla.afroallure.co vs the app domain).
    const basePath = businessSitePath(result.result.url_name, '', (await headers()).get('host')).replace(/\/$/, '')

    // No published site: a page that sends clients to booking when the business
    // takes bookings (it's noindex, see generateMetadata), otherwise a real 404.
    const notPublished = () => {
        if (!(result.result.services ?? []).length) notFound()
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
                <p className="text-muted-foreground">{result.result.business_name}&rsquo;s website isn&rsquo;t published yet.</p>
                <a href={`${basePath}/book`}><Button>Book with {result.result.business_name}</Button></a>
            </div>
        )
    }

    // A business that hasn't built its booking site yet has no editor row —
    // this used to crash the page (web_editors[0] is undefined).
    if (!result.result || !result.result.web_editors?.[0]) return notPublished()

    // What the stylist entered, as schema.org data for search engines (published sites only).
    const profile = await loadStylistProfile(result.result.url_name)
    const ld = profile?.published ? <JsonLd data={localBusinessLd(profile, bookingUrl(profile.urlName))} /> : null

    if ((result.result.web_editors[0].type as string) === 'BUILDER') {
        const clean = sanitizePage((result.result.web_editors[0] as any).builder_data)
        const info = result.result.published_site && clean.ok ? await loadSiteInfo(result.result.business_id) : null
        if (!info || !clean.ok) {
            return notPublished()
        }
        const planType = effectivePlanType((result.result as any).plan_type) === 'GROWTH' ? 'GROWTH' : 'STARTER'
        const extras = await loadBuilderExtras(result.result.business_id, info, basePath)
        return (
            <div className="min-h-screen">
                {ld}
                <BuilderPage page={clean.page} metadata={{ info, basePath, planType, businessId: result.result.business_id, ...extras }} />
            </div>
        )
    }

    if (result.result.web_editors[0].type === 'TEMPLATE') {
        // Template sites can be unpublished; their booking page keeps working.
        // A row that only holds a booking-page look (no template chosen) isn't a site yet.
        const rawSite = (result.result.web_editors[0] as any).site_data
        const chosen = !!rawSite && typeof rawSite.templateId === 'string'
        const info = result.result.published_site && chosen ? await loadSiteInfo(result.result.business_id) : null
        if (!info) {
            return notPublished()
        }
        // Template sites render as their template's starter page in the website builder (same text, photos and colors).
        const site = parseSiteData(rawSite)
        const planType = effectivePlanType((result.result as any).plan_type) === 'GROWTH' ? 'GROWTH' : 'STARTER'
        const extras = await loadBuilderExtras(result.result.business_id, info, basePath)
        return (
            <div className="min-h-screen">
                {ld}
                <BuilderPage site={site} metadata={{ info, basePath, planType, businessId: result.result.business_id, ...extras }} />
            </div>
        )
    }

    if (result.result.web_editors[0].type === 'SECTIONS') {
        const brandColor = result.result.brand_color ?? '#FC6161'
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                {ld}
                <SectionsRenderer
                    sections={result.result.web_editors[0].section_data ?? []}
                    basePath={basePath}
                    brandColor={brandColor}
                    services={result.result.services ?? []}
                />
                <a href={`${basePath}/book`}>
                    <Button className='my-10'>Book Now</Button>
                </a>
                <BookingByAfroAllure />
            </div>
        )
    }

    // Puck Editor
    const rawFonts = extractFontsFromPuckData(JSON.parse(result.result.web_editors[0].editor_data!))
    const fontsUsed = rawFonts.map((font) => ({
        ...font,
        family: normalizeFont(font.family),
    }))

    return (
        <div>
            {ld}
            <RuntimeFontLoader fonts={fontsUsed} />
            <PuckRenderer editorData={JSON.parse(result.result.web_editors[0].editor_data!)} />
            <BookingByAfroAllure />
        </div>
    )
}
