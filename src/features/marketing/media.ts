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
    /**
     * Screenshots played in order with a crossfade, standing in for a screen
     * recording. `tap` marks where the next click lands (percent of the image),
     * shown as a ripple just before the next screenshot.
     */
    | { kind: 'steps'; steps: Step[] }

export interface Step {
    src: string
    /** How long this screenshot stays up, in ms (default 2600). */
    ms?: number
    /** [x, y] in percent of the image. */
    tap?: [number, number]
}

/** A UI card cropped from a screenshot, floated over a stage. */
export interface Callout {
    src: string
    alt: string
    /** Position and width in percent of the stage. */
    x: number
    y: number
    w: number
}

export interface Credit {
    name: string
    /** Instagram handle without the @. */
    instagram?: string
    city?: string
}

export type StylistMedia = Exclude<MediaSource, { kind: 'steps' }> & {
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
     * 'stage' sets a crop of the dashboard straight on the page with a soft
     * shadow; 'stage-phone' sets a phone screenshot in a slim phone. Both slide
     * in as they scroll into view.
     */
    frame?: 'laptop' | 'phone' | 'plain' | 'stage' | 'stage-phone'
    /**
     * For 'stage': the edge the graphic runs off ('right' in heroes, 'bottom'
     * in rows). That edge fades into the page and the graphic slides in from
     * that side. 'none' (default) shows it whole, sliding up from below.
     */
    bleed?: 'right' | 'left' | 'bottom' | 'none'
    /** UI cards around the graphic; they bob gently. */
    callouts?: Callout[]
    /** True when AfroAllure made this from the demo business, so it can be swapped for a real capture later. */
    demo?: boolean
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
    // Made from the Braids by Kayla demo business (demo: true). Swap any of these
    // for a real capture by replacing the file or the entry.

    // /features/analytics
    'analytics:hero': {
        kind: 'image', src: '/demos/analytics-hero.webp', frame: 'stage', bleed: 'right', demo: true,
        alt: 'AfroAllure Analytics: $3,835 this month, up 20.8%, with revenue for the last 12 months',
        callouts: [
            { src: '/demos/analytics-callout-top.webp', alt: 'Top service: Silk Press, $5,595 from 65 bookings', x: -8, y: -4, w: 50 },
            { src: '/demos/analytics-callout-due.webp', alt: 'Nia R. is due for a visit: usually every 42 days, last seen 60 days ago', x: -6, y: 97, w: 62 },
        ],
    },
    'analytics:row-1': { kind: 'image', src: '/demos/analytics-row-1.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'Financial summary: gross earned, deposits, fees and net earnings for the year and all time' },
    'analytics:row-2': { kind: 'image', src: '/demos/analytics-row-2.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'Service analytics ranking services by revenue, with bookings, returning clients and average price' },
    'analytics:row-3': { kind: 'image', src: '/demos/analytics-row-3.webp', frame: 'stage', bleed: 'none', demo: true, alt: 'Booking performance: completion and cancellation rates, and bookings by day and by hour' },
    'analytics:row-4': { kind: 'image', src: '/demos/analytics-row-4.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The Due for a Visit list: clients past their usual time between visits' },
    // /features/client-management
    'client-management:hero': {
        kind: 'image', src: '/demos/client-management-hero.webp', frame: 'stage', bleed: 'right', demo: true,
        alt: 'Manage Clientele in AfroAllure: every client with their email and phone, plus Banned List, Import and Add Client',
        callouts: [
            { src: '/demos/client-management-callout-history.webp', alt: 'A client\'s history: 3 appointments, $750 total', x: -9, y: -12, w: 50 },
            { src: '/demos/client-management-callout-banned.webp', alt: 'The Banned List with an Unban button for each client', x: -6, y: 74, w: 50 },
        ],
    },
    'client-management:row-1': {
        kind: 'steps', frame: 'stage', demo: true,
        alt: 'Opening a client, tapping Ban Client, and finding them on the Banned List',
        steps: [
            { src: '/demos/client-management-ban-1.webp', tap: [9.2, 52.4] },
            { src: '/demos/client-management-ban-2.webp', tap: [34.5, 75.4] },
            { src: '/demos/client-management-ban-3.webp', tap: [62, 13.9] },
            { src: '/demos/client-management-ban-4.webp', ms: 3400 },
        ],
    },
    'client-management:row-2': { kind: 'image', src: '/demos/client-management-row-2.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The client table: first name, last name, email and phone' },
    'client-management:row-3': { kind: 'image', src: '/demos/client-management-row-3.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'Appointments grouped by client, with each client\'s visit count, total and every appointment' },
    'client-management:row-4': { kind: 'image', src: '/demos/client-management-row-4.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'Importing clients from a CSV: found 7 clients, with a preview before importing' },
    'for-businesses:bento-client-management': { kind: 'image', src: '/demos/client-management-row-2.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The AfroAllure client table' },

    // /features/scheduling
    'scheduling:hero': {
        // A narrow form: it runs off the bottom at about its real size rather than being blown up to run off the right.
        kind: 'image', src: '/demos/scheduling-row-1.webp', frame: 'stage', bleed: 'bottom', demo: true,
        alt: 'Creating an appointment in AfroAllure: Knotless Braids, medium, mid-back, with Require deposit ticked',
        callouts: [
            { src: '/demos/scheduling-callout-due.webp', alt: 'The client\'s pay page: $50.00 due now', x: 58, y: 24, w: 52 },
            { src: '/demos/scheduling-callout-pending.webp', alt: 'The new appointment, Pending until the deposit is paid', x: -5, y: 60, w: 52 },
        ],
    },
    'scheduling:row-1': { kind: 'image', src: '/demos/scheduling-row-1.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The Create Appointment form, filled in for a new client with a deposit required' },
    'scheduling:row-2': { kind: 'image', src: '/demos/scheduling-row-2.webp', frame: 'stage-phone', demo: true, alt: 'The client\'s Pay Deposit & Confirm page on a phone: appointment summary and $50.00 due now' },
    'scheduling:row-3': { kind: 'image', src: '/demos/scheduling-row-3.webp', frame: 'stage', demo: true, alt: 'A Pending appointment with the deposit pending and the Send Confirmation Link button' },
    'scheduling:row-4': {
        kind: 'steps', frame: 'stage-phone', demo: true,
        alt: 'The client picks Card, pays the $50 deposit with a card, and sees Payment received from Braids by Kayla',
        steps: [
            { src: '/demos/scheduling-pay-1.webp', tap: [50, 67.7] },
            { src: '/demos/scheduling-pay-2.webp', tap: [50, 93.4], ms: 3000 },
            { src: '/demos/scheduling-pay-3.webp', ms: 3400 },
        ],
    },
    'for-businesses:bento-scheduling': { kind: 'image', src: '/demos/scheduling-row-3.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'A Pending appointment waiting on its deposit' },

    // /features/payments
    'payments:hero': {
        kind: 'steps', frame: 'stage-phone', demo: true,
        alt: 'The end-of-appointment pay page: the client adds a 20% tip, pays $64.00 by card and sees Payment received',
        steps: [
            { src: '/demos/payments-hero-1.webp', tap: [77, 64.3] },
            { src: '/demos/payments-hero-2.webp', tap: [50, 64.8] },
            { src: '/demos/payments-hero-3.webp', tap: [50, 93.3], ms: 3000 },
            { src: '/demos/payments-hero-4.webp', ms: 3400 },
        ],
        callouts: [
            { src: '/demos/payments-callout-qr.webp', alt: 'Scan to pay: a $45.00 payment QR code to show the client', x: -14, y: 10, w: 38 },
            { src: '/demos/payments-cash-2.webp', alt: 'Paid in cash: Alexis Ward, $150.00 paid', x: 66, y: 70, w: 50 },
        ],
    },
    'payments:row-1': { kind: 'image', src: '/demos/payments-row-1.webp', frame: 'stage-phone', demo: true, alt: 'Booking checkout on a phone: Silk Press, $95 total, $50 deposit due now' },
    'payments:row-2': { kind: 'image', src: '/demos/payments-row-2.webp', frame: 'stage-phone', demo: true, alt: 'The pay page with 15%, 20% and 25% tips: 20% picked, $64.00 due' },
    'payments:row-3': {
        kind: 'image', src: '/demos/payments-row-3.webp', frame: 'stage', demo: true,
        alt: 'Today\'s appointment with Send Payment Link and Show Payment QR',
        callouts: [{ src: '/demos/payments-callout-qr.webp', alt: 'The payment QR code', x: 74, y: -8, w: 38 }],
    },
    'payments:row-4': {
        kind: 'image', src: '/demos/payments-cash-1.webp', frame: 'stage', demo: true,
        alt: 'An unpaid appointment with "They came — Mark Paid (Cash)"',
        callouts: [{ src: '/demos/payments-cash-2.webp', alt: 'After marking paid: Completed, $150.00 paid', x: 62, y: 30, w: 56 }],
    },
    'payments:demo': { kind: 'image', src: '/demos/payments-demo.webp', frame: 'stage', demo: true, alt: 'Earnings: total balance, the next payout and when it arrives, and Instant Payout terms' },
    'for-businesses:bento-payments': { kind: 'image', src: '/demos/payments-row-2.webp', frame: 'stage-phone', demo: true, alt: 'The pay page with tip options' },

    // /features/website-builder: the demo site in four of the builder's templates
    'website-builder:hero': {
        kind: 'steps', frame: 'stage', bleed: 'right', demo: true,
        alt: 'The same site switched between four templates in the AfroAllure website builder',
        steps: [
            { src: '/demos/website-builder-app-5.webp', ms: 2400 },
            { src: '/demos/website-builder-app-3.webp', ms: 2400 },
            { src: '/demos/website-builder-app-4.webp', ms: 2400 },
            { src: '/demos/website-builder-app-2.webp', ms: 2400 },
        ],
    },
    'website-builder:row-1': {
        kind: 'steps', frame: 'stage', bleed: 'right', demo: true,
        alt: 'Templates: picking Fade House, then Use Fade House, and the site is rebuilt in that template with the demo\'s photos',
        steps: [
            { src: '/demos/website-builder-row1-1.webp', tap: [29, 87.8] },
            { src: '/demos/website-builder-row1-2.webp', tap: [77, 92] },
            { src: '/demos/website-builder-row1-3.webp', ms: 3400 },
        ],
    },
    'website-builder:row-2': {
        kind: 'steps', frame: 'stage', bleed: 'left', demo: true,
        alt: 'Site look: picking a different color palette, and the whole site restyles',
        steps: [
            { src: '/demos/website-builder-row2-2.webp', tap: [84.4, 93.4] },
            { src: '/demos/website-builder-row2-3.webp', ms: 3400 },
        ],
    },
    'website-builder:row-3': {
        kind: 'steps', frame: 'stage', bleed: 'right', demo: true,
        alt: 'Uploading a logo, then Remove background: the logo\'s cream background is cleared, previewed on a checkerboard and on the site',
        steps: [
            { src: '/demos/website-builder-row3-1.webp', tap: [82.7, 36.4] },
            { src: '/demos/website-builder-row3-2.webp', tap: [89.4, 66.4] },
            { src: '/demos/website-builder-row3-3.webp', ms: 4000 },
        ],
    },
    'website-builder:row-4': {
        kind: 'steps', frame: 'stage', bleed: 'none', demo: true,
        alt: 'Moving the Reviews section up in the section list, then previewing the site on a phone',
        steps: [
            { src: '/demos/website-builder-row4-1.webp', tap: [11.6, 50.8] },
            { src: '/demos/website-builder-row4-2.webp', tap: [28.8, 2.8] },
            { src: '/demos/website-builder-row4-3.webp', ms: 3400 },
        ],
    },
    // /for-businesses hero: the dashboard, the booking site, the numbers, with the client paying alongside
    'for-businesses:hero': {
        kind: 'steps', frame: 'stage', demo: true,
        alt: 'A tour of AfroAllure: the dashboard with today\'s schedule, the stylist\'s booking site, and revenue in Analytics, with a client\'s $64.00 pay page',
        steps: [
            { src: '/demos/for-businesses-tour-1.webp', ms: 2800 },
            { src: '/demos/for-businesses-tour-2.webp', ms: 2800 },
            { src: '/demos/for-businesses-tour-3.webp', ms: 2800 },
        ],
        callouts: [{ src: '/demos/for-businesses-callout-pay.webp', alt: 'The client\'s pay page: Silk Press balance plus a tip, $64.00 due now', x: 80, y: 42, w: 28 }],
    },
    'for-businesses:bento-website-builder': { kind: 'image', src: '/demos/website-builder-site-3.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'A booking site made with the website builder' },

    // /features/reminders (texts and emails from the real templates, scripts/render-demo-emails.tsx)
    'reminders:hero': {
        kind: 'image', src: '/demos/reminders-texts.webp', frame: 'stage-phone', demo: true,
        alt: 'Texts from Braids by Kayla: the booking confirmation, reminders the day before and an hour before, and the pay link',
        callouts: [{ src: '/demos/email-rebook.webp', alt: 'The "time for your next appointment" email', x: 58, y: 58, w: 52 }],
    },
    'reminders:row-1': {
        kind: 'image', src: '/demos/email-reminder.webp', frame: 'stage', bleed: 'bottom', demo: true,
        alt: 'The reminder email: date, time, service, location and the prep checklist',
        callouts: [{ src: '/demos/reminders-callout-text.webp', alt: 'The reminder text: your Knotless Braids is tomorrow at 10:00 AM', x: 46, y: 58, w: 62 }],
    },
    'reminders:row-2': { kind: 'image', src: '/demos/reminders-row-2.webp', frame: 'stage', demo: true, alt: 'Reminder settings: booking notifications for you, and reminders to clients 24 hours and 1 hour before' },
    'reminders:row-3': {
        kind: 'image', src: '/demos/email-rebook.webp', frame: 'stage', demo: true, alt: 'The rebooking reminder email: time for your next Knotless Braids',
        callouts: [{ src: '/demos/reminders-callout-rebook.webp', alt: 'A service\'s Rebooking reminder: 8 weeks after their visit', x: 30, y: 84, w: 78 }],
    },
    'for-businesses:bento-reminders': { kind: 'image', src: '/demos/reminders-texts.webp', frame: 'stage-phone', demo: true, alt: 'Reminder texts on a client\'s phone' },

    // /features/loyalty (emails rendered from the real templates by scripts/render-demo-emails.tsx)
    'loyalty:hero': {
        kind: 'image', src: '/demos/email-loyalty-progress.webp', frame: 'stage', demo: true,
        alt: 'The loyalty email: "Thanks for coming in." Nia is 2 more visits away from $20 off, with 3 of 5 stamps filled',
        callouts: [
            { src: '/demos/loyalty-stats.webp', alt: '44 members, 113 repeat visits, 35 rewards earned', x: 4, y: -14, w: 92 },
            { src: '/demos/loyalty-members.webp', alt: 'Loyalty members and how close each is to a reward', x: -12, y: 80, w: 58 },
        ],
    },
    'loyalty:row-1': { kind: 'image', src: '/demos/loyalty-row-1.webp', frame: 'stage', demo: true, alt: 'Rewards settings: a punch card, $20 off every 5 visits, rewards expire after 180 days' },
    'loyalty:row-2': { kind: 'image', src: '/demos/email-loyalty-earned.webp', frame: 'stage', demo: true, alt: 'The "You earned $20 off" email with the reward code' },
    'loyalty:row-3': { kind: 'image', src: '/demos/loyalty-row-3.webp', frame: 'stage', demo: true, alt: 'The rebook bonus: an extra visit when a client comes back within 35 days' },
    'loyalty:row-4': { kind: 'image', src: '/demos/loyalty-row-4.webp', frame: 'stage-phone', demo: true, alt: 'The booking page\'s contact step with "Have a reward code?"' },
    'for-businesses:bento-loyalty': { kind: 'image', src: '/demos/email-loyalty-earned.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The "You earned $20 off" email' },

    // /features/referrals
    'referrals:hero': {
        kind: 'image', src: '/demos/referrals-hero.webp', frame: 'stage-phone', demo: true,
        alt: 'The booking page from a referral link: "Bri sent you here. New clients get $10 off their first visit."',
        callouts: [{ src: '/demos/referrals-callout-recent.webp', alt: 'Recent referrals: who came in through whose link', x: 60, y: 56, w: 50 }],
    },
    'referrals:row-1': { kind: 'image', src: '/demos/referrals-row-1.webp', frame: 'stage', demo: true, alt: 'Referral settings: $10 off for both the client who shared and the new friend' },
    'referrals:row-2': { kind: 'image', src: '/demos/email-referral-invite.webp', frame: 'stage', demo: true, alt: 'The referral invite email with the client\'s link to share' },
    'referrals:row-3': { kind: 'image', src: '/demos/referrals-row-3.webp', frame: 'stage-phone', demo: true, alt: 'Checkout with the "Bri sent you here" banner' },
    'referrals:row-4': { kind: 'image', src: '/demos/email-referral-earned.webp', frame: 'stage', demo: true, alt: 'The "You earned $10 off" email after a friend\'s visit' },
    'referrals:demo': { kind: 'image', src: '/demos/referrals-demo.webp', frame: 'stage', demo: true, alt: 'How it\'s going: referred clients, bookings, revenue, rewards and top referrers' },
    'for-businesses:bento-referrals': { kind: 'image', src: '/demos/referrals-hero.webp', frame: 'stage-phone', demo: true, alt: 'The "Bri sent you here" banner on the booking page' },

    // /features/smart-pricing
    'smart-pricing:hero': {
        kind: 'steps', frame: 'stage-phone', demo: true,
        alt: 'A client picks Medium, then Waist, then Butt for Knotless Braids, and the total updates to $340 and 9 hours',
        steps: [
            { src: '/demos/smart-pricing-hero-1.webp', tap: [63.2, 36.5] },
            { src: '/demos/smart-pricing-hero-2.webp', tap: [68, 53.6] },
            { src: '/demos/smart-pricing-hero-3.webp', tap: [86.6, 57.7] },
            { src: '/demos/smart-pricing-hero-4.webp', ms: 3400 },
        ],
        callouts: [
            { src: '/demos/smart-pricing-callout-above.webp', alt: 'Small · Butt: $420 for 11 hours, $35.45 an hour, above your rate', x: -8, y: 18, w: 72 },
            { src: '/demos/smart-pricing-callout-under.webp', alt: 'Jumbo · Shoulder: $27.50 an hour, suggested price $150', x: 36, y: 72, w: 72 },
        ],
    },
    'smart-pricing:row-1': { kind: 'image', src: '/demos/smart-pricing-row-1.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The size × length grid for Knotless Braids: a price and extra time for every combination' },
    'smart-pricing:row-2': { kind: 'image', src: '/demos/smart-pricing-row-2.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'Am I charging enough? Take-home per hour for each size and length against a $29 hourly goal' },
    'smart-pricing:row-3': { kind: 'image', src: '/demos/smart-pricing-row-3.webp', frame: 'stage', demo: true, alt: 'Jumbo · Shoulder is under the hourly goal with a suggested price of $150, and the Use suggested price button' },
    'for-businesses:bento-smart-pricing': { kind: 'image', src: '/demos/smart-pricing-row-1.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'The size × length price grid' },

    'for-businesses:bento-analytics': {
        kind: 'image', src: '/demos/analytics-hero.webp', frame: 'stage', bleed: 'bottom', demo: true, alt: 'Revenue this month and over the last 12 months in AfroAllure Analytics',
    },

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
    // The demo business in the builder's templates (swap for real stylists' sites as they come in).
    { src: '/demos/website-builder-site-1.webp', name: 'Noir Atelier template', caption: 'Dark luxury: noir, ivory and champagne gold' },
    { src: '/demos/website-builder-site-2.webp', name: 'Ivory Maison template', caption: 'Light luxury: ivory, espresso and bronze' },
    { src: '/demos/website-builder-site-3.webp', name: 'Fade House template', caption: 'Bold and loud' },
    { src: '/demos/website-builder-site-4.webp', name: 'Atelier Clair template', caption: 'Soft and minimal' },
    { src: '/demos/website-builder-site-5.webp', name: 'Rouge Maison template', caption: 'Magazine-cover color' },
    { src: '/demos/website-builder-site-6.webp', name: 'Coil & Crown template', caption: 'Vibrant and expressive' },
]

export function mediaFor(slug: MarketingPageSlug): StylistMedia[] {
    return STYLIST_MEDIA.filter(m => m.pages === 'all' || m.pages.includes(slug))
}

export function slotMedia(slug: MarketingPageSlug, slot: SlotName): SlotMedia | undefined {
    return SLOT_MEDIA[`${slug}:${slot}`]
}
