import { safeHref } from '@/lib/safeHref'
import { SECTION_LABELS, type SectionType } from '../types'

/**
 * Where a builder link goes:
 *   'book'            → the booking page
 *   'book:<id>'       → the booking page with that service picked
 *   '#services'       → a section on this page
 *   anything else     → an outside link, made safe (https/mailto/tel only)
 */
export function resolveHref(href: string | undefined, bookHref: (serviceId?: string) => string): string {
    const h = (href ?? '').trim()
    if (!h || h === 'book') return bookHref()
    if (h.startsWith('book:')) return bookHref(h.slice(5))
    if (/^#[a-z0-9-]+$/i.test(h)) return h
    return safeHref(h)
}

/** The id a section gets on the page, e.g. "services": what '#services' scrolls to. */
export const anchorFor = (type: SectionType, anchor?: string) =>
    (anchor || type.replace(/([a-z])([A-Z])/g, '$1-$2')).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')

/**
 * The sections a button or menu link can scroll to: the ones on the page, in
 * order. Two with the same link name are listed once, since the link goes to
 * the first. A link to a section that isn't there stays listed, so it shows.
 */
export function sectionLinks(content: { type: string; props?: unknown }[], current?: string): { href: string; label: string }[] {
    const out: { href: string; label: string }[] = []
    for (const { type, props } of content) {
        const name = SECTION_LABELS[type as SectionType]
        if (!name || type === 'Navbar' || type === 'Spacer') continue
        const custom = (props as { style?: { anchor?: string } } | undefined)?.style?.anchor
        const href = `#${anchorFor(type as SectionType, custom)}`
        if (href === '#' || out.some(l => l.href === href)) continue
        out.push({ href, label: custom ? `${name} (${href})` : name })
    }
    if (current?.startsWith('#') && !out.some(l => l.href === current)) out.push({ href: current, label: `${current} (not on your page)` })
    return out
}
