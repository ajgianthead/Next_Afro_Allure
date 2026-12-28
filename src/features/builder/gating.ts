// What each plan can use. Starter: layouts 1–8 and the basic animations of
// every section. Growth: everything. A Starter business keeps any Pro choice
// already live on its site (e.g. after a trial or a cancelled Growth plan)
// but can't make new ones: once it publishes a change away from a Pro choice,
// that choice needs Growth again. This is deliberately silent: the editor
// shows no Growth notices or locks for choices that match the live site.

import { ambientTier, entranceTier, hoverTier, scrollTier } from './animation/presets'
import { layoutTier, type SectionAnimation, type SiteThemeProps } from './types'

export type PlanType = 'STARTER' | 'GROWTH'

interface PageSection { type: string; props: { id?: string; layout?: number; animation?: SectionAnimation } }

export const canUsePro = (plan: PlanType) => plan === 'GROWTH'

/** Sections in `next` that use a Pro layout or animation Starter can't pick (anything not already published as is). */
export function proViolations(next: PageSection[], published: PageSection[], plan: PlanType): { id: string; type: string; what: 'layout' | 'animation' }[] {
    if (canUsePro(plan)) return []
    const before = new Map(published.map(s => [s.props.id, s]))
    const out: { id: string; type: string; what: 'layout' | 'animation' }[] = []
    for (const s of next) {
        const id = s.props.id ?? ''
        const prev = before.get(id)
        const layout = s.props.layout ?? 1
        if (layoutTier(layout, s.type) === 'pro' && !keepsLayout(prev, s.type, layout)) {
            out.push({ id, type: s.type, what: 'layout' })
        }
        if (s.props.animation && newProAnimation(s.props.animation, prev)) {
            out.push({ id, type: s.type, what: 'animation' })
        }
    }
    return out
}

/** The live section (same id) still has this layout. */
export const keepsLayout = (live: PageSection | undefined, type: string, layout: number) =>
    !!live && live.type === type && (live.props.layout ?? 1) === layout

type ProField = 'entrance' | 'scroll' | 'hover' | 'ambient' | 'countUp'

/** Whether one animation choice is Growth-only. */
export function animationFieldIsPro(field: ProField, a: SectionAnimation): boolean {
    switch (field) {
        case 'entrance': return entranceTier(a.entrance) === 'pro'
        case 'scroll': return scrollTier(a.scroll) === 'pro'
        case 'hover': return hoverTier(a.hover) === 'pro'
        case 'ambient': return ambientTier(a.ambient) === 'pro'
        case 'countUp': return !!a.countUp
    }
}

/** The live section (same id) already has this animation choice. Timing tweaks don't count as a change. */
export const keepsAnimationField = (live: PageSection | undefined, field: ProField, value: unknown) =>
    !!live?.props.animation && live.props.animation[field] === value

/** The animation uses a Growth-only choice the live section doesn't already have. */
export const newProAnimation = (a: SectionAnimation, live: PageSection | undefined) =>
    (['entrance', 'scroll', 'hover', 'ambient', 'countUp'] as const).some(f => animationFieldIsPro(f, a) && !keepsAnimationField(live, f, a[f]))

// ─── Site-wide motion (Site look) ────────────────────────────────────────────

type Motion = Pick<SiteThemeProps, 'intro' | 'smoothScroll' | 'viewCursor' | 'motionKept'>

const introOn = (m: Partial<Motion> | null | undefined) => !!m?.intro && m.intro !== 'none'

/** The site-wide motion settings that are switched on. */
export const motionOn = (m: Partial<Motion> | null | undefined) => introOn(m) || !!m?.smoothScroll || !!m?.viewCursor

/**
 * Whether one motion setting may be published: always on Growth; on Starter
 * only when it's off, or the live site already has it from a Growth plan.
 */
export function keepsMotion(key: 'intro' | 'smoothScroll' | 'viewCursor', next: Partial<Motion>, live: Partial<Motion> | null | undefined, plan: PlanType): boolean {
    if (canUsePro(plan)) return true
    const on = key === 'intro' ? introOn(next) : !!next[key]
    if (!on) return true
    return !!live?.motionKept && next[key] === live[key]
}

/** Motion settings Starter can't publish. */
export const motionViolations = (next: Partial<Motion>, live: Partial<Motion> | null | undefined, plan: PlanType) =>
    (['intro', 'smoothScroll', 'viewCursor'] as const).filter(k => !keepsMotion(k, next, live, plan))

/**
 * The root props to publish: Growth stamps `motionKept` so the motion keeps
 * playing if the plan lapses; Starter carries the live stamp forward.
 */
export function stampMotion<T extends Partial<Motion>>(next: T, live: Partial<Motion> | null | undefined, plan: PlanType): T & Pick<Motion, 'motionKept'> {
    if (canUsePro(plan)) return { ...next, motionKept: motionOn(next) || undefined }
    return { ...next, motionKept: live?.motionKept && motionOn(next) ? true : undefined }
}
