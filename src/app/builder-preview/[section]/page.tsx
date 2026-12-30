import { notFound } from 'next/navigation'
import { TEMPLATE_IDS, type TemplateId } from '@/features/siteBuilder/themes'
import { LayoutGallery } from './LayoutGallery'
import { loadSiteInfo } from '@/features/siteBuilder/server/loadSite'
import { StarterPreview, TemplateCompare } from './TemplateCompare'

export const metadata = { title: 'Builder layout preview', robots: { index: false } }

/**
 * Development only: every layout of one section, with sample data, for
 * checking layouts by eye and for the visual tests (phone / tablet / desktop).
 * /builder-preview/hero?scheme=ink-gold&template=maison-tresse
 * /builder-preview/template-fade-house?v=old|new  (a template site, old renderer vs. builder page)
 * /builder-preview/starter-noir-atelier  (a luxury starter page)
 * /builder-preview/policies?business=<id>  (a real business's details: policies, hours, services)
 */
export default async function Page({ params, searchParams }: {
    params: Promise<{ section: string }>
    searchParams: Promise<{ template?: string; scheme?: string; only?: string; v?: string; business?: string }>
}) {
    if (process.env.NODE_ENV === 'production' && process.env.BUILDER_PREVIEW !== '1') notFound()
    const { section } = await params
    const q = await searchParams
    if (section.startsWith('starter-')) return <StarterPreview id={section.replace(/^starter-/, '')} />
    const t = section.replace(/^template-/, '')
    if (section.startsWith('template-') && (TEMPLATE_IDS as readonly string[]).includes(t)) {
        return <TemplateCompare template={t as TemplateId} which={q.v === 'old' ? 'old' : 'new'} />
    }
    const info = q.business && /^[0-9a-f-]{36}$/i.test(q.business) ? await loadSiteInfo(q.business) : null
    return <LayoutGallery section={section} template={q.template} scheme={q.scheme} only={q.only ? Number(q.only) : undefined} info={info} />
}
