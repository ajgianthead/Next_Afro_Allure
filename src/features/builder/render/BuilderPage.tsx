'use client'

import { useMemo } from 'react'
import { Render, type Data } from '@puckeditor/core'
import type { SiteData } from '@/features/siteBuilder/siteData'
import { renderConfig } from '../config'
import { templateToBuilder } from '../presets'
import type { BuilderMetadata } from './context'
import { primaryHeroId } from './headings'

/** A live builder page: a published page, or a template site shown as its template's starter page. */
export function BuilderPage({ page, site, metadata }: { page?: unknown; site?: SiteData; metadata: BuilderMetadata }) {
    const data = useMemo(() => (page ?? (site ? templateToBuilder(site, metadata.info) : { root: { props: {} }, content: [] })) as Data, [page, site, metadata.info])
    // One h1 per page: the main Hero's heading, or the site's name when there's no Hero.
    const primaryHeadingId = useMemo(() => primaryHeroId(data.content), [data])
    const siteName = String((data.root?.props as { siteName?: unknown } | undefined)?.siteName ?? '').trim() || metadata.info.businessName
    return (
        <>
            {primaryHeadingId === null && <h1 className="sr-only">{siteName}</h1>}
            <Render config={renderConfig} data={data} metadata={{ ...metadata, primaryHeadingId } as unknown as Record<string, unknown>} />
        </>
    )
}
