// Real photos, reels, videos and screen recordings on the marketing pages.
// No stock or AI-generated faces: stylists' work only with their yes, credited
// by name. See ./README.md for how to add an item and what permission to get.
//
// Three lists:
//   STYLIST_MEDIA  the "Real work" gallery on each page
//   SLOT_MEDIA     fills one of a page's visuals (the hero, the demo frame, a
//                  feature row) with a real video, screen recording or photo
//   SITE_SHOWCASE  sites made with the website builder, on /features/website-builder
// A slot not filled in keeps its animated demo or, on the feature pages and
// /for-businesses, a placeholder that names the slot key to add here.

export type MarketingPageSlug =
    | 'braiders' | 'locticians' | 'natural-hair' | 'wigs-and-installs'
    | 'nails' | 'lashes' | 'brows' | 'makeup'
    | 'scheduling' | 'website-builder' | 'smart-pricing' | 'reminders' | 'payments'
    | 'analytics' | 'loyalty' | 'referrals' | 'client-management'
    | 'for-businesses'

export type MediaSource =
    /** A photo in /public, e.g. '/stylists/kayla-knotless.jpg'. */
    | { kind: 'image'; src: string }
    /** An MP4 in /public (a downloaded reel or a screen recording, under ~8 MB). `poster` is a still from it. */
    | { kind: 'video'; src: string; poster?: string }
    /** A public Instagram reel or post, embedded. `code` is the part after /reel/ or /p/ in its link. */
    | { kind: 'instagram'; code: string }

export interface Credit {
    name: string
    /** Instagram handle without the @. */
    instagram?: string
    city?: string
}

export type StylistMedia = MediaSource & {
    /** What the picture shows, for screen readers: "Medium knotless braids, waist length". */
    alt: string
    credit: Credit
    /** The date the stylist said yes (YYYY-MM-DD). Keep their message too. */
    permissionGiven: string
    /** Where it appears: page slugs, or 'all' for every page. */
    pages: MarketingPageSlug[] | 'all'
}

/**
 * Slots each page can fill: its hero visual, its demo frame, the phone beside
 * its menu, and its feature rows in order. /for-businesses also has one card
 * per feature (bento-<feature>).
 */
export type SlotName = 'hero' | 'demo' | 'menu' | 'row-1' | 'row-2' | 'row-3' | 'row-4'
    | 'bento-scheduling' | 'bento-website-builder' | 'bento-payments' | 'bento-analytics' | 'bento-smart-pricing'
    | 'bento-reminders' | 'bento-loyalty' | 'bento-referrals' | 'bento-client-management'

export type SlotMedia = MediaSource & {
    alt: string
    /** Required when a stylist or client is shown, with the date they said yes. */
    credit?: Credit
    permissionGiven?: string
    /**
     * How to show it: 'laptop' for screen recordings of the dashboard or booking
     * site (16:10), 'phone' for vertical reels and phone recordings (9:16),
     * 'plain' for anything else. Instagram reels always use the phone frame.
     */
    frame?: 'laptop' | 'phone' | 'plain'
}

export const STYLIST_MEDIA: StylistMedia[] = [
    // Example: uncomment and fill in once a stylist says yes.
    // {
    //     kind: 'instagram',
    //     code: 'C9xYz123AbC',
    //     alt: 'Stylist spotlight reel: boho knotless braids',
    //     credit: { name: 'Kayla Johnson', instagram: 'braidsbykayla', city: 'Atlanta' },
    //     permissionGiven: '2026-10-07',
    //     pages: ['braiders', 'smart-pricing'],
    // },
]

/** Keyed `${page}:${slot}`, e.g. 'braiders:hero' or 'payments:demo'. */
export const SLOT_MEDIA: Partial<Record<`${MarketingPageSlug}:${SlotName}`, SlotMedia>> = {
    // 'payments:hero': { kind: 'video', src: '/demos/payments-hero.mp4', poster: '/demos/payments-hero.jpg', alt: 'A client paying and tipping from the end-of-appointment link', frame: 'phone' },
    // 'scheduling:row-1': { kind: 'image', src: '/demos/create-appointment.png', alt: 'The Create Appointment form in the AfroAllure dashboard', frame: 'laptop' },
    // 'braiders:row-1': { kind: 'video', src: '/demos/booking-braids.mp4', poster: '/demos/booking-braids.jpg', alt: 'A client booking medium knotless braids on a phone', frame: 'phone' },
}

/** A full-page screenshot of a site made with the website builder. */
export interface ShowcaseSite {
    /** A desktop screenshot in /public, e.g. '/showcase/lash-studio.jpg'. */
    src: string
    /** Optional phone screenshot of the same site. */
    phoneSrc?: string
    name: string
    /** One line on its style, e.g. 'Soft & minimal: lash studio'. */
    caption: string
    /** Live site, if it should link out. */
    href?: string
}

/** Up to six sites; empty spots show placeholders (website-builder:site-1 … site-6). */
export const SITE_SHOWCASE: ShowcaseSite[] = [
    // { src: '/showcase/lash-studio.jpg', name: 'Lashed by Nia', caption: 'Soft & minimal: lash studio' },
]

export function mediaFor(slug: MarketingPageSlug): StylistMedia[] {
    return STYLIST_MEDIA.filter(m => m.pages === 'all' || m.pages.includes(slug))
}

export function slotMedia(slug: MarketingPageSlug, slot: SlotName): SlotMedia | undefined {
    return SLOT_MEDIA[`${slug}:${slot}`]
}
