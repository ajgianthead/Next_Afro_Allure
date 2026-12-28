'use client'

import { createContext, useContext } from 'react'
import { createUsePuck } from '@puckeditor/core'
import type { SiteData, SiteInfo } from '@/features/siteBuilder/siteData'
import type { PlanType } from '../gating'
import type { StoredPage } from '../page'

/** Reads Puck's editor state (selection, data, history) with a selector. */
export const usePuck = createUsePuck()

export interface EditorContextValue {
    info: SiteInfo
    /** The business's old template site, for template previews' photos and text. */
    site: SiteData | null
    businessId: string
    plan: PlanType
    /** Opens the "this needs Growth" prompt. */
    askUpgrade: (what: string) => void
    /** The published page: Pro choices it already has stay usable on Starter. */
    live: StoredPage | null
    /** Building at /free-booking without an account yet: nothing can be uploaded. */
    guest?: boolean
}

const EditorContext = createContext<EditorContextValue | null>(null)
export const EditorProvider = EditorContext.Provider
export function useEditor(): EditorContextValue {
    const v = useContext(EditorContext)
    if (!v) throw new Error('useEditor must be used inside the builder editor')
    return v
}

/** The live version of a section, by id. */
export function useLiveSection(id: string) {
    const { live } = useEditor()
    return live?.content.find(s => s.props.id === id) as { type: string; props: { id: string; layout?: number; animation?: any } } | undefined
}

export const ROOT_ZONE = 'root:default-zone'
