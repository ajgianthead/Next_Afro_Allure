// /features/<feature> pages: one feature each, told as a story: the problem a
// pro has, then how AfroAllure solves it, step by step. Keep every claim true
// of AfroAllure today. Every visual is a placeholder until its screenshot or
// recording is added to SLOT_MEDIA in ./media.ts (the slot key shows on the
// placeholder).

import type { MarketingPageContent, Visual } from './content'
import type { SlotName } from './media'
import {
    dollars, GROWTH_MONTHLY_CENTS, GROWTH_YEARLY_CENTS, SMS_MONTHLY_CENTS, SMS_MONTHLY_TEXTS, STARTER_LIMITS, TRIAL_DAYS,
} from '../billing/plans'
import { FREE_FEE_LABEL, INSTANT_PAYOUT_FEE_LABEL, STRIPE_PROCESSING_LABEL } from '@/lib/fees'

const GROWTH_PRICE = `${dollars(GROWTH_MONTHLY_CENTS)}/mo or ${dollars(GROWTH_YEARLY_CENTS)}/yr`
const ON_GROWTH = `part of Growth (${GROWTH_PRICE}). Try it free for ${TRIAL_DAYS} days, monthly or yearly`
const FEE = `On Starter (free), each booking payment costs ${FREE_FEE_LABEL}. On Growth (${dollars(GROWTH_MONTHLY_CENTS)}/mo), you pay standard card processing only (${STRIPE_PROCESSING_LABEL}), with no platform fee. There's no AfroAllure fee on tips or on cash.`

const shot = (slot: SlotName, frame: 'laptop' | 'phone', description: string): Visual =>
    ({ slot, widget: { kind: 'placeholder', media: 'screenshot', frame, description } })
const recording = (slot: SlotName, frame: 'laptop' | 'phone', description: string): Visual =>
    ({ slot, widget: { kind: 'placeholder', media: 'recording', frame, description } })

export type FeatureSlug =
    | 'scheduling' | 'website-builder' | 'smart-pricing' | 'reminders' | 'payments'
    | 'analytics' | 'loyalty' | 'referrals' | 'client-management'

/** Old feature URLs that moved, so links already shared keep working. */
export const FEATURE_REDIRECTS: Record<string, FeatureSlug> = {
    'style-menus': 'smart-pricing',
    calendar: 'scheduling',
    'no-show-protection': 'scheduling',
}

export const FEATURES: Record<FeatureSlug, MarketingPageContent> = {
    scheduling: {
        slug: 'scheduling',
        kind: 'feature',
        metaTitle: 'Scheduling & Appointments with Deposits | AfroAllure',
        metaDescription: 'Create an appointment, require a deposit, and AfroAllure sends your client a link to pay. It stays Pending until they pay, confirms itself when they do, and cancels itself after 24 hours if they don\'t.',
        eyebrow: 'Scheduling & Appointments',
        heroTitle: <>Book it. Hold it.<br /><em>Get the deposit.</em></>,
        heroBody: 'Create an appointment, require a deposit, and AfroAllure handles the rest. Your client gets a link to pay, the spot is held as Pending, and it confirms itself the moment they pay.',
        theme: { accent: '#5B4BC4', hero: 'split-accent' },
        heroVisual: recording('hero', 'laptop', 'Create an appointment in the dashboard, turn on Require deposit, save, and it lands on the calendar as Pending'),
        sections: [
            { type: 'pains', style: 'cards' },
            { type: 'rows' },
            { type: 'facts' },
            { type: 'steps', style: 'cards' },
            { type: 'benefits', style: 'checklist' },
        ],
        painsTitle: 'Booking the appointment was the easy part.',
        pains: [
            { title: 'Which app did they pay on?', body: 'Cash App, Zelle, Venmo, PayPal. You\'re scrolling four apps trying to match a $50 deposit to a name.' },
            { title: 'Did they even send it?', body: '"Sent!" turns into finding out at the chair that it never came through.' },
            { title: 'Confirming by hand', body: 'Even after you find the deposit, you still have to go back and mark the appointment confirmed.' },
        ],
        solutionTitle: 'Require a deposit. AfroAllure does the chasing.',
        rows: [
            {
                eyebrow: 'Step 1 · Create', title: 'Add the appointment in seconds.',
                body: 'Pick the client, service, date and time from your dashboard. New clients are saved to your client list automatically.',
                visual: shot('row-1', 'laptop', 'The Create Appointment form, filled in'),
            },
            {
                eyebrow: 'Step 2 · Require a deposit', title: 'Flip on "Require deposit."',
                body: 'AfroAllure emails your client a secure link to pay. One place, one way to pay, nothing to track down.',
                visual: shot('row-2', 'phone', 'The client\'s "Confirm your appointment" email, or the page with Pay Deposit & Confirm'),
            },
            {
                eyebrow: 'Step 3 · Pending', title: 'Their spot is held as Pending.',
                body: 'Your client has 24 hours to pay. Until then the appointment shows as Pending, so you always know who has paid. Need to nudge them? Resend the link in one tap.',
                visual: shot('row-3', 'laptop', 'An appointment showing the Pending badge and the button to resend the confirmation link'),
            },
            {
                eyebrow: 'Step 4 · Confirmed or cancelled', title: 'Paid? It confirms itself. Not paid? It cancels itself.',
                body: 'When the deposit comes in, the appointment flips to Confirmed. No checking, no clicking. If 24 hours pass without payment, AfroAllure cancels it and frees the slot for someone who\'s ready.',
                visual: recording('row-4', 'laptop', 'The client pays the deposit on a phone, then the dashboard shows the appointment as Confirmed'),
            },
        ],
        facts: [
            ['24 hrs', 'for clients to pay their deposit'],
            ['0', 'payment apps to check'],
            ['1 tap', 'to resend a pay link'],
        ],
        steps: {
            title: 'From DM to confirmed, without the follow-up',
            steps: [
                { title: 'Create the appointment', body: 'From your dashboard, for a DM, call or walk-in.' },
                { title: 'Require a deposit', body: 'AfroAllure emails your client a link to pay it.' },
                { title: 'Client pays within 24 hours', body: 'The appointment is held as Pending until they do.' },
                { title: 'Confirmed automatically', body: 'Paid appointments confirm themselves. Unpaid ones cancel after 24 hours.' },
            ],
        },
        benefitsTitle: 'Everything your scheduling handles',
        benefitsIntro: 'Appointments you add and appointments clients book online land on the same calendar.',
        benefits: [
            { title: 'Every deposit in one place', body: 'Deposits are paid through AfroAllure, so you never match screenshots to names again.' },
            { title: 'A status you can trust', body: 'Pending means not paid yet. Confirmed means the deposit is in.' },
            { title: 'No manual confirming', body: 'The appointment confirms itself the moment the deposit is paid.' },
            { title: 'Unpaid slots open back up', body: 'After 24 hours without payment, the appointment is cancelled and the time is free again.' },
            { title: 'Clients saved automatically', body: 'Everyone you book joins your client list with their name, email and phone.' },
            { title: 'Online booking too', body: 'Clients can book themselves on your booking site and pay their deposit at checkout.' },
        ],
        faq: [
            ['What if my client doesn\'t pay?', 'The appointment stays Pending for 24 hours. If the deposit still isn\'t paid, AfroAllure cancels it, frees the time, and lets you and your client know.'],
            ['Can I resend the link?', 'Yes. Open the Pending appointment and resend the confirmation link in one tap.'],
            ['Where does the deposit go?', 'Into your Stripe balance, then out to your bank on your payout schedule.'],
            ['Can I book without a deposit?', 'Yes. Leave "Require deposit" off and the appointment is added without one.'],
            ['What does it cost?', `${FEE} Starter is free for up to ${STARTER_LIMITS.bookingsPerMonth} bookings a month; Growth (${GROWTH_PRICE}) is unlimited.`],
        ],
        related: ['/features/payments', '/features/reminders', '/features/client-management'],
    },

    'website-builder': {
        slug: 'website-builder',
        kind: 'feature',
        metaTitle: 'Website Builder for Beauty Pros | Your Brand, Booking Built In | AfroAllure',
        metaDescription: 'Build your booking site top to bottom in your brand colors, fonts, logo and layout. Start from a template, then customize every section. No code, and clients book right on it.',
        eyebrow: 'Website Builder',
        heroTitle: <>A website that looks like <em>your brand,</em> not a template.</>,
        heroBody: 'Build your booking site from top to bottom: your colors, your fonts, your logo, your layout. No code, no designer, and booking is built in.',
        theme: { accent: '#A3477A', hero: 'centered-dark' },
        heroVisual: recording('hero', 'laptop', 'Switch the same site between three starter templates, then change the brand color'),
        sections: [
            { type: 'pains', style: 'quotes' },
            { type: 'rows' },
            { type: 'gallery', eyebrow: 'Made with AfroAllure', title: 'Same builder. Completely different brands.', body: 'Every site here was built with the AfroAllure website builder.' },
            { type: 'steps', style: 'timeline' },
            { type: 'benefits', style: 'grid' },
        ],
        painsTitle: 'Your work is premium. Your link shouldn\'t look generic.',
        pains: [
            { title: 'Every page looks the same', body: 'When all you can change is a profile photo, every pro looks interchangeable.' },
            { title: 'Designers add up', body: 'A custom site costs hundreds up front, plus more every time you want a change.' },
            { title: 'Your link-in-bio is a maze', body: 'Instagram, a screenshot of your prices, a separate booking app. Clients get lost.' },
        ],
        solutionTitle: 'Build it your way, top to bottom.',
        rows: [
            {
                eyebrow: 'Templates & layouts', title: 'Start from a template, or from scratch.',
                body: 'Pick a starter site, then mix and match section layouts: hero, services, gallery, reviews, about, contact and more.',
                visual: recording('row-1', 'laptop', 'Open Templates, pick one, and watch the site fill in'),
            },
            {
                eyebrow: 'Colors & fonts', title: 'Your colors. Your fonts. Everywhere.',
                body: 'Set your brand colors and fonts once and every section follows. Change your mind and the whole site updates.',
                visual: recording('row-2', 'laptop', 'In the Theme panel, pick a palette and a font; the site restyles live'),
            },
            {
                eyebrow: 'Logo', title: 'Your logo, sized and shaped right.',
                body: 'Upload your logo, remove its background right in the editor, and set its size and shape.',
                visual: recording('row-3', 'laptop', 'Upload a logo, remove its background, and resize it'),
            },
            {
                eyebrow: 'Layout & motion', title: 'Photos, videos and a little movement.',
                body: 'Put photos or videos anywhere, drag sections into order, add animations, and preview on phone, tablet and desktop before you publish.',
                visual: recording('row-4', 'laptop', 'Drag a section into a new spot, then switch to the phone preview'),
            },
        ],
        steps: {
            title: 'Live in an afternoon',
            steps: [
                { title: 'Pick a template', body: 'Start from a finished site or a blank page.' },
                { title: 'Add your brand', body: 'Colors, fonts, logo, photos and videos.' },
                { title: 'Arrange your sections', body: 'Drag them into order and choose each one\'s layout.' },
                { title: 'Publish to your link', body: 'Share it in your bio, your DMs and your stories.' },
            ],
        },
        benefitsTitle: 'Everything your site does',
        benefitsIntro: 'Your website and your booking page are the same place, so clients go from looking to booked without leaving.',
        benefits: [
            { title: 'Fully on-brand', body: 'Your colors, fonts and logo on every section, not ours.' },
            { title: 'Booking built in', body: 'Clients pick a service and a time and pay their deposit right on your site.' },
            { title: 'No code', body: 'Click, type, drag. Nothing to install and nothing to break.' },
            { title: 'Looks right on phones', body: 'Every layout is built for the phone screens your clients book from.' },
            { title: 'Your own link', body: 'A site at yourname.afroallure.co to put in your bio.' },
            { title: 'Update anytime', body: 'Change a price, a photo or your whole look whenever you like.' },
        ],
        faq: [
            ['Do I need design skills?', 'No. Start from a template that already looks finished, then change only what you want.'],
            ['Which fonts can I use?', 'Pick from the Google Fonts library, for headings and for body text.'],
            ['What\'s on Starter and what\'s on Growth?', `Every plan can build and publish a site. Pro layouts, animations and live extras are ${ON_GROWTH}.`],
            ['Will it work on phones?', 'Yes. Preview it on phone, tablet and desktop in the editor before you publish.'],
        ],
        related: ['/features/smart-pricing', '/features/scheduling', '/for/braiders'],
    },

    analytics: {
        slug: 'analytics',
        kind: 'feature',
        metaTitle: 'Analytics for Beauty Pros | Revenue, Top Services & Clients Due Back | AfroAllure',
        metaDescription: 'See what you earned, online and in cash, which services pay the most, your busiest days and hours, and which clients are due for their next visit.',
        eyebrow: 'Analytics',
        heroTitle: <>Know your numbers.<br /><em>Grow on purpose.</em></>,
        heroBody: 'See what you earned, which services pay the most, and which clients are due back, so your next move is based on facts, not feelings.',
        theme: { accent: '#2B7A8C', hero: 'split-dark' },
        heroVisual: shot('hero', 'laptop', 'The top of the Analytics page'),
        sections: [
            { type: 'pains', style: 'numbered' },
            { type: 'rows' },
            { type: 'facts' },
            { type: 'steps', style: 'timeline' },
            { type: 'benefits', style: 'bento' },
        ],
        painsTitle: 'Busy isn\'t the same as profitable.',
        pains: [
            { title: 'Guessing what works', body: 'You feel booked up but can\'t say which services actually pay the bills.' },
            { title: 'Slow days sneak up', body: 'If you can\'t see your busiest days and hours, you can\'t plan for the quiet ones.' },
            { title: 'Regulars quietly drift', body: 'A client who came every six weeks hasn\'t been back in three months, and nobody noticed.' },
        ],
        solutionTitle: 'Your business, in numbers you can act on.',
        rows: [
            {
                eyebrow: 'Revenue', title: 'See exactly what you made.',
                body: 'Revenue over time, paid online and in cash, plus fees and payouts in one view.',
                visual: shot('row-1', 'laptop', 'The revenue overview and chart'),
            },
            {
                eyebrow: 'Services', title: 'Know which services earn the most.',
                body: 'Your most-booked and highest-earning services, so you can promote the winners and rethink the rest.',
                visual: shot('row-2', 'laptop', 'Service analytics'),
            },
            {
                eyebrow: 'Timing', title: 'Plan around your busiest days and hours.',
                body: 'See when clients want you. Set your hours, run a slow-day special, or price for peak times.',
                visual: shot('row-3', 'laptop', 'Bookings by day and by hour'),
            },
            {
                eyebrow: 'Retention', title: 'We tell you who\'s due back.',
                body: 'AfroAllure learns how often each client usually books. When someone is past their usual time, they appear under Due for a Visit with their last visit and favorite service, so you can reach out before they drift. Clients slipping further away appear under At Risk.',
                visual: shot('row-4', 'laptop', 'Client Insights: the Due for a Visit list'),
            },
        ],
        facts: [
            ['Due', 'clients flagged before they drift'],
            ['Cash + card', 'both counted'],
            ['0', 'spreadsheets to keep'],
        ],
        steps: {
            title: 'Nothing to set up',
            steps: [
                { title: 'Take bookings and payments', body: 'Online, added by you, paid by card or in cash.' },
                { title: 'Analytics fills itself in', body: 'Every appointment and payment is counted as it happens.' },
                { title: 'Spot what\'s working', body: 'Your top services, best days and busiest hours.' },
                { title: 'Reach out to who\'s due', body: 'Clients past their usual visit, before they go elsewhere.' },
            ],
        },
        benefitsTitle: 'What your numbers tell you',
        benefitsIntro: 'Everything comes from your real bookings and payments.',
        benefits: [
            { title: 'Due for a Visit', body: 'Clients who are past their usual time between appointments, with their last visit and favorite service.' },
            { title: 'Revenue at a glance', body: 'This month, this year and all time.' },
            { title: 'Cash counted too', body: 'Appointments you mark Paid (Cash) are part of your totals.' },
            { title: 'Loyal and At-Risk clients', body: 'Your regulars, your top spender, and who hasn\'t been back in a while.' },
            { title: 'Top services', body: 'What gets booked most and what earns the most.' },
            { title: 'Peak days and hours', body: 'When clients want you, so you can plan your week.' },
        ],
        faq: [
            ['Does cash show up?', 'Yes. Appointments you mark Paid (Cash) count toward your revenue.'],
            ['How is "due" worked out?', 'From each client\'s own history: how often they usually book and how long it has been since their last visit.'],
            ['Do I set anything up?', 'No. Analytics fills in from your bookings and payments.'],
            ['Which plan is it on?', `Analytics is ${ON_GROWTH}.`],
        ],
        related: ['/features/loyalty', '/features/reminders', '/features/payments'],
    },

    'smart-pricing': {
        slug: 'smart-pricing',
        kind: 'feature',
        metaTitle: 'Smart Pricing for Braiders & Stylists | Price by Size, Length & Hourly Rate | AfroAllure',
        metaDescription: 'Price every size and length, and check each price against the hourly rate you want to pay yourself after product costs. AfroAllure shows the gap and suggests a fair price.',
        eyebrow: 'Smart Pricing',
        heroTitle: <>Stop guessing.<br /><em>Price with confidence.</em></>,
        heroBody: 'Price by size and length so clients see the right price up front, and check every price against the hourly rate you want to pay yourself.',
        theme: { accent: '#A86B3C', hero: 'split-light' },
        heroVisual: recording('hero', 'phone', 'A client picks a size and length on the booking page, and the price and time update'),
        sections: [
            { type: 'pains', style: 'numbered' },
            { type: 'rows' },
            { type: 'steps', style: 'cards' },
            { type: 'facts' },
            { type: 'benefits', style: 'grid' },
        ],
        painsTitle: 'One price never fits every head.',
        pains: [
            { title: 'Flat prices cost you', body: 'Waist-length smedium knotless at the same price as shoulder-length large? You\'re working hours for free.' },
            { title: 'Pricing is a guess', body: 'You copy what others charge and hope it covers your time and your product.' },
            { title: 'Endless DMs', body: '"How much for medium, mid-back?" Every price question turns into a conversation.' },
        ],
        solutionTitle: 'Flexible prices, checked against what you want to earn.',
        rows: [
            {
                eyebrow: 'Size & length', title: 'Price every size and length.',
                body: 'Set a price and extra time for each combination. Clients pick theirs when booking and see the exact price and time.',
                bullets: ['9 starter templates for braids and locs', 'Quick Fill builds the whole grid from one starting price', 'Turn off any combination you don\'t offer'],
                visual: shot('row-1', 'laptop', 'The size × length price grid editor'),
            },
            {
                eyebrow: 'Am I charging enough?', title: 'Pay yourself what you\'re worth.',
                body: 'Enter the hourly rate you want, what you spend on product per client, and your hair cost if you supply it. AfroAllure shows your real take-home per hour for every option.',
                visual: shot('row-2', 'laptop', 'The rate check, with Under your rate / On target / Above your rate labels'),
            },
            {
                eyebrow: 'See the gap', title: 'Find the gap, then close it.',
                body: 'Say a 3-hour service is priced at $150 and uses $10 of product. You want $50 an hour. That service needs to be $160, so you\'re $10 short every time. AfroAllure flags it Under your rate and suggests a new price you can apply in one click.',
                visual: shot('row-3', 'laptop', 'Suggested prices and the Use suggested prices button'),
            },
        ],
        facts: [
            ['9', 'starter templates for braids and locs'],
            ['1 click', 'to apply suggested prices'],
            ['Every', 'size and length priced on its own'],
        ],
        steps: {
            title: 'A fair menu in four steps',
            steps: [
                { title: 'Pick a starter template', body: 'Knotless, box braids, twists, locs and more.' },
                { title: 'Fill your grid', body: 'Type your prices or Quick Fill them from one starting price.' },
                { title: 'Check your rate', body: 'Enter your hourly goal and product costs, and see the gaps.' },
                { title: 'Publish', body: 'Clients see the exact price for the size and length they pick.' },
            ],
        },
        benefitsTitle: 'Pricing that works for you and your clients',
        benefitsIntro: 'Clients get a clear price before they book. You get paid for your time.',
        benefits: [
            { title: 'Price per size and length', body: 'Every combination gets its own price.' },
            { title: 'Time adjusts too', body: 'Longer styles book longer slots, so your day stays accurate.' },
            { title: 'Hourly rate check', body: 'See your take-home per hour for every option.' },
            { title: 'Product and hair counted', body: 'Supplies and hair you provide come off before your rate is worked out.' },
            { title: 'Quick Fill', body: 'Build the whole grid from one starting price and a step per size and length.' },
            { title: 'Suggested prices', body: 'Rounded up to the next $5 and applied in one click.' },
        ],
        faq: [
            ['Can clients bring their own hair?', 'Yes. Choose whether hair is included, supplied by you for a fee, or brought by the client.'],
            ['Can I turn off some sizes?', 'Yes. Switch off any size and length combination you don\'t offer.'],
            ['Is it only for braids?', 'No. Any service can have options; the starter templates cover braids and locs.'],
            ['Do clients see my hourly rate?', 'No. The rate check is only in your dashboard.'],
        ],
        related: ['/features/website-builder', '/features/scheduling', '/for/braiders'],
    },

    reminders: {
        slug: 'reminders',
        kind: 'feature',
        metaTitle: 'Appointment Reminders by Email & Text, Plus Rebook Reminders | AfroAllure',
        metaDescription: `Email reminders 24 hours and 1 hour before every visit, text reminders with the SMS add-on (${dollars(SMS_MONTHLY_CENTS)}/mo), and rebook reminders that bring clients back on time.`,
        eyebrow: 'Reminders',
        heroTitle: <>Nobody forgets.<br /><em>Everyone shows up.</em></>,
        heroBody: 'Email and text reminders for you and your clients before every appointment, plus rebooking reminders that bring clients back when it\'s time for their next one.',
        theme: { accent: '#3B6FD9', hero: 'centered-dark' },
        heroVisual: shot('hero', 'phone', 'A text reminder on a client\'s phone'),
        sections: [
            { type: 'pains', style: 'cards' },
            { type: 'rows' },
            { type: 'facts' },
            { type: 'steps', style: 'timeline' },
            { type: 'benefits', style: 'bento' },
        ],
        painsTitle: 'A forgotten appointment costs you twice.',
        pains: [
            { title: 'Clients forget', body: 'A missed appointment is an empty chair and lost income.' },
            { title: 'You forget too', body: 'Running a full week from memory and DMs means surprises.' },
            { title: 'Regulars don\'t rebook', body: 'They mean to come back in six weeks, then life happens.' },
        ],
        solutionTitle: 'Reminders before the visit, and after it.',
        rows: [
            {
                eyebrow: 'Before the appointment', title: 'Reminders that send themselves.',
                body: 'Clients get a reminder 24 hours and 1 hour before their appointment by email, and by text with the SMS Reminders add-on.',
                visual: shot('row-1', 'phone', 'The reminder email and the reminder text'),
            },
            {
                eyebrow: 'For you', title: 'Your schedule, in your inbox.',
                body: 'Turn on your own reminders so you know what\'s coming tomorrow and in the next hour.',
                visual: shot('row-2', 'laptop', 'Reminder settings for you and your clients'),
            },
            {
                eyebrow: 'After the appointment', title: 'Bring them back right on time.',
                body: 'Set a rebooking reminder on any service, 2 to 12 weeks after the visit. When it\'s time, the client gets an email with a link to book that same service. Already rebooked? We skip it.',
                visual: shot('row-3', 'laptop', 'The Rebooking reminder setting on a service, plus the "Time for your next…" email'),
            },
        ],
        facts: [
            ['24h + 1h', 'reminders before every visit'],
            ['2–12 wks', 'rebook timing you choose'],
            ['Email + text', 'two ways to reach clients'],
        ],
        steps: {
            title: 'Set it once',
            steps: [
                { title: 'Turn on reminders', body: 'For your clients, for yourself, or both.' },
                { title: 'Set rebook timing', body: 'Per service, from 2 to 12 weeks after the visit.' },
                { title: 'Clients get reminded', body: 'Before every appointment, by email and text.' },
                { title: 'They come back', body: 'Rebook reminders link straight to booking that service.' },
            ],
        },
        benefitsTitle: 'Reminders that keep your chair full',
        benefitsIntro: 'Each one can be switched on or off.',
        benefits: [
            { title: 'Fewer no-shows', body: 'Clients are reminded the day before and the hour before.' },
            { title: 'Client reminders', body: 'By email, with the time in your business\'s time zone.' },
            { title: 'Your reminders', body: 'Know what\'s next without opening the app.' },
            { title: 'Rebook reminders', body: 'An email when it\'s time for their next appointment, with a link to book it.' },
            { title: 'Text messages', body: `The SMS Reminders add-on on Growth: ${dollars(SMS_MONTHLY_CENTS)}/mo for ${SMS_MONTHLY_TEXTS} texts.` },
            { title: 'Skips clients already booked', body: 'Nobody gets a rebook reminder for an appointment they already have.' },
        ],
        faq: [
            ['How do texts work, and what do they cost?', `Texts are the SMS Reminders add-on on Growth, ${dollars(SMS_MONTHLY_CENTS)}/mo for ${SMS_MONTHLY_TEXTS} texts. Email reminders are included.`],
            ['Do clients opt in to texts?', 'Yes. Only clients who tick "Text me about this appointment" when they book get texts, and anyone who replies STOP is never texted again.'],
            ['Can I choose the timing?', 'Turn the 24-hour and 1-hour reminders on or off, and choose each service\'s rebook timing.'],
            ['What if they already rebooked?', 'Then no rebook reminder is sent.'],
        ],
        related: ['/features/scheduling', '/features/loyalty', '/for/locticians'],
    },

    payments: {
        slug: 'payments',
        kind: 'feature',
        metaTitle: 'Accepting Payments: Deposits, Pay Links, Tips & Payouts | AfroAllure',
        metaDescription: `Deposits at booking, a pay-and-tip link sent 15 minutes before the appointment ends, QR codes, cash tracking and fast payouts. No platform fee on Growth.`,
        eyebrow: 'Accepting Payments',
        heroTitle: <>Get paid without<br /><em>chasing anyone.</em></>,
        heroBody: 'Deposits, payment links, tips and payouts in one place. When an appointment is wrapping up, your client already has a link to pay.',
        theme: { accent: '#2F7D5B', hero: 'split-dark' },
        heroVisual: recording('hero', 'phone', 'The client\'s end-of-appointment pay page: picking a 20% tip and paying'),
        sections: [
            { type: 'pains', style: 'quotes' },
            { type: 'rows' },
            { type: 'demo', title: 'Your money, on your schedule.', body: `Payments go to your Stripe balance and pay out to your bank automatically. Need it today? Instant payout for ${INSTANT_PAYOUT_FEE_LABEL}.`, visual: shot('demo', 'laptop', 'The Earnings tab with the balance and Instant Payout') },
            { type: 'facts' },
            { type: 'steps', style: 'timeline' },
            { type: 'benefits', style: 'grid' },
        ],
        painsTitle: 'The end of the appointment shouldn\'t be awkward.',
        pains: [
            { title: 'The money conversation', body: 'Your hands are full, the client reaches for their phone, and now you\'re spelling your Cash App tag.' },
            { title: 'Payments everywhere', body: 'Deposits on one app, balances on another, cash in your pocket. Your books never add up.' },
            { title: 'Tips get skipped', body: 'When tipping is awkward, it doesn\'t happen.' },
        ],
        solutionTitle: 'Every payment, start to finish, in one place.',
        rows: [
            {
                eyebrow: 'Deposits', title: 'Deposits collected at booking.',
                body: 'Require a deposit on any service. Clients pay when they book online, or through the link AfroAllure sends for appointments you create.',
                visual: shot('row-1', 'phone', 'Booking checkout with the deposit'),
            },
            {
                eyebrow: 'End of appointment', title: 'The bill arrives before the goodbye.',
                body: '15 minutes before the appointment ends, your client gets a link by text and email to pay the balance and add a tip. They pay when they\'re ready. Nothing is ever charged automatically.',
                visual: shot('row-2', 'phone', 'The pay-link text and the pay page with 15%, 20% and 25% tips'),
            },
            {
                eyebrow: 'Links & QR', title: 'Send a link or show a QR code.',
                body: 'Send a payment link by hand, or show a QR code at your station so clients can pay on the spot.',
                visual: shot('row-3', 'laptop', 'An appointment with Send Payment Link and Show Payment QR'),
            },
            {
                eyebrow: 'Cash', title: 'Paid in cash? One tap.',
                body: 'Mark it Paid (Cash) and it\'s recorded with everything else, so your Analytics, loyalty and referral rewards stay accurate.',
                visual: shot('row-4', 'laptop', 'The Mark Paid (Cash) button and the "Paid (cash)" badge'),
            },
        ],
        facts: [
            ['0%', 'platform fee on Growth: card processing only'],
            ['$0', 'AfroAllure fee on tips and cash'],
            ['Instant', 'payouts when you need them'],
        ],
        steps: {
            title: 'Set up once, paid every time',
            steps: [
                { title: 'Connect Stripe', body: 'A few minutes, right from your dashboard.' },
                { title: 'Set your deposits', body: 'A flat amount or a percentage of the service.' },
                { title: 'Pay links send themselves', body: '15 minutes before each appointment ends.' },
                { title: 'Get paid out', body: 'To your bank automatically, or instantly when you choose.' },
            ],
        },
        benefitsTitle: 'Everything about getting paid',
        benefitsIntro: 'On Growth you pay only standard card processing, and AfroAllure never takes a cut of tips.',
        benefits: [
            { title: 'Deposits', body: 'Collected at booking, so the time is protected.' },
            { title: 'Automatic pay links', body: 'Sent by text and email near the end of every appointment.' },
            { title: 'Tips', body: 'Built into the pay page, and AfroAllure takes no cut of them.' },
            { title: 'QR code', body: 'For clients who want to pay right at your station.' },
            { title: 'Cash tracking', body: 'Cash payments count in your analytics and rewards.' },
            { title: 'Fast payouts', body: `Standard payouts are free. Instant payouts are ${INSTANT_PAYOUT_FEE_LABEL}.` },
        ],
        faq: [
            ['What does AfroAllure charge?', `${FEE} Standard payouts to your bank are free.`],
            ['Will my client be charged automatically?', 'No. The pay link lets your client pay when they\'re ready; nothing is charged without them.'],
            ['When do I get paid?', `Standard payouts are free and usually arrive in 2 business days. Instant payouts arrive in about 30 minutes for ${INSTANT_PAYOUT_FEE_LABEL}.`],
            ['Which payment methods can clients use?', 'Cards on every plan. Apple Pay, Google Pay, Cash App Pay and Amazon Pay on Growth.'],
            ['What if they don\'t pay?', 'If the balance is still unpaid 30 minutes after the appointment ends, it\'s flagged Incomplete and you get a reminder to follow up or mark it paid in cash.'],
        ],
        related: ['/features/scheduling', '/features/analytics', '/for/braiders'],
    },

    loyalty: {
        slug: 'loyalty',
        kind: 'feature',
        metaTitle: 'Loyalty Program for Stylists | Digital Punch Card & Spend Rewards | AfroAllure',
        metaDescription: 'Reward clients by visits or by spend. AfroAllure tracks every completed visit, issues reward codes automatically, and emails clients their progress. No paper cards.',
        eyebrow: 'Loyalty Program',
        heroTitle: <>A loyalty card that<br /><em>fills itself in.</em></>,
        heroBody: 'Reward clients for coming back, by visits or by spend. AfroAllure tracks every visit, issues the reward code, and emails your client their progress. No paper cards, no spreadsheets.',
        theme: { accent: '#C9974A', hero: 'split-light' },
        heroVisual: shot('hero', 'phone', 'The loyalty update email with the stamp card'),
        sections: [
            { type: 'pains', style: 'cards' },
            { type: 'rows' },
            { type: 'steps', style: 'timeline' },
            { type: 'facts' },
            { type: 'benefits', style: 'bento' },
        ],
        painsTitle: 'Your regulars deserve more than a thank-you.',
        pains: [
            { title: 'Paper cards get lost', body: 'And you can\'t tell who\'s close to a reward.' },
            { title: 'Tracking by hand doesn\'t last', body: 'Notes app, spreadsheet, memory: it falls apart by month two.' },
            { title: 'No reason to come back sooner', body: 'Clients stretch their maintenance when nothing pulls them back on time.' },
        ],
        solutionTitle: 'Rewards that run themselves.',
        rows: [
            {
                eyebrow: 'Set it up', title: 'Pick how clients earn.',
                body: 'A punch card (every 5 visits, or any number up to 50) or spend-based (every $500, or any amount). The reward is dollars off or percent off.',
                visual: shot('row-1', 'laptop', 'The Rewards settings'),
            },
            {
                eyebrow: 'Automatic', title: 'Every visit counts automatically.',
                body: 'When an appointment is completed, paid online or in cash, progress updates on its own. When a client hits the goal, AfroAllure issues a reward code and emails it to them.',
                visual: shot('row-2', 'phone', 'The "You earned $20 off" email with the reward code'),
            },
            {
                eyebrow: 'Rebook bonus', title: 'Reward clients for coming back on time.',
                body: 'Clients earn an extra visit when they return within your window. Perfect for retwists, fills and touch-ups.',
                visual: shot('row-3', 'laptop', 'The rebook bonus setting'),
            },
            {
                eyebrow: 'Redeem', title: 'Redeemed in one step.',
                body: 'Clients enter their code when they book and the discount comes off automatically. You can also apply a reward to an appointment, gift one for a birthday, or adjust progress by hand.',
                visual: shot('row-4', 'phone', 'The booking page with "Have a reward code?"'),
            },
        ],
        facts: [
            ['Automatic', 'progress after every visit'],
            ['2 ways', 'to earn: visits or spend'],
            ['$ or %', 'your choice of reward'],
        ],
        steps: {
            title: 'Running in five minutes',
            steps: [
                { title: 'Choose visits or spend', body: 'A punch card, or a reward for every amount spent.' },
                { title: 'Pick the reward', body: 'Dollars off or a percentage off.' },
                { title: 'Clients earn automatically', body: 'Progress emails go out after every completed visit.' },
                { title: 'They redeem when booking', body: 'The discount comes off the moment they enter their code.' },
            ],
        },
        benefitsTitle: 'A loyalty program without the busywork',
        benefitsIntro: 'Set it once in Rewards. AfroAllure keeps count.',
        benefits: [
            { title: 'Punch card or spend', body: 'Reward visits, or reward money spent. Tips don\'t count toward spend.' },
            { title: 'Automatic emails', body: 'Clients see their progress after every visit, and their code when they earn one.' },
            { title: 'Rebook bonus', body: 'An extra visit for coming back on schedule.' },
            { title: 'Codes tied to the client', body: 'A code only works with the email or phone it was issued to.' },
            { title: 'Expiry you control', body: 'From 30 days to a year, or never.' },
            { title: 'Member stats', body: 'Members, rewards issued and redeemed, and returning visits.' },
        ],
        faq: [
            ['Do clients need an account?', 'No. They get their progress and their codes by email.'],
            ['Can rewards expire?', 'Yes, if you want: after 30, 60, 90 or 180 days, a year, or never.'],
            ['Do cash visits count?', 'Yes. Every completed appointment counts, paid online or in cash.'],
            ['Which plan is it on?', `The loyalty program is ${ON_GROWTH}.`],
        ],
        related: ['/features/referrals', '/features/reminders', '/features/analytics'],
    },

    referrals: {
        slug: 'referrals',
        kind: 'feature',
        metaTitle: 'Client Referral Program for Stylists | Give & Get Rewards | AfroAllure',
        metaDescription: 'Give every client a personal link. Friends get a discount on their first visit, and the client who shared earns a reward once that visit is completed. Only real, new clients count.',
        eyebrow: 'Client Referral Program',
        heroTitle: <>Your best clients<br /><em>bring your next ones.</em></>,
        heroBody: 'Give every client a personal link to share. Their friend gets a discount on their first visit, and your client earns a reward when that friend comes in.',
        theme: { accent: '#C2477F', hero: 'split-accent' },
        heroVisual: shot('hero', 'phone', 'The booking page with the "Bri sent you here" banner'),
        sections: [
            { type: 'pains', style: 'numbered' },
            { type: 'rows' },
            { type: 'demo', title: 'See who\'s growing your business.', body: 'Referred clients, bookings, revenue, rewards and your top referrers in one place, so you know who to thank.', visual: shot('demo', 'laptop', 'The "How it\'s going" stats and Top referrers') },
            { type: 'steps', style: 'cards' },
            { type: 'facts' },
            { type: 'benefits', style: 'checklist' },
        ],
        painsTitle: 'Word of mouth works. You just can\'t see it.',
        pains: [
            { title: 'Referrals go unrewarded', body: 'A client sends you three friends and gets a thank-you.' },
            { title: 'Who sent who?', body: '"My cousin told me about you." Which cousin?' },
            { title: 'Promo codes get passed around', body: 'To people who\'ve already booked with you before.' },
        ],
        solutionTitle: 'Turn word of mouth into a program.',
        rows: [
            {
                eyebrow: 'Set it up', title: 'Choose the reward.',
                body: 'Dollars or percent off. Reward both people, just the client who shared, or just the new friend. Set how long codes last and a limit per client.',
                visual: shot('row-1', 'laptop', 'The referral settings'),
            },
            {
                eyebrow: 'Share', title: 'Every client gets their own link.',
                body: 'Email every client their personal link in one click, or copy it to text or DM.',
                visual: shot('row-2', 'phone', 'The referral invite email'),
            },
            {
                eyebrow: 'Book', title: 'The friend saves on their first visit.',
                body: 'Booking through the link, the friend sees who sent them and the discount comes off automatically.',
                visual: shot('row-3', 'phone', 'The "sent you here" banner and the discounted checkout'),
            },
            {
                eyebrow: 'Reward', title: 'Rewards for real visits only.',
                body: 'Your client earns their reward once their friend\'s appointment is completed. Cancellations, no-shows and refunds don\'t count. Only genuinely new clients qualify, and nobody can refer themselves.',
                visual: shot('row-4', 'phone', 'The "You earned $10 off" email'),
            },
        ],
        facts: [
            ['Real visits', 'rewards only after a completed appointment'],
            ['New clients', 'only: existing clients don\'t count'],
            ['1 link', 'per client'],
        ],
        steps: {
            title: 'How a referral works',
            steps: [
                { title: 'Set the reward', body: 'What the friend gets, what your client gets, or both.' },
                { title: 'Send clients their links', body: 'By email in one click, or copy any client\'s link.' },
                { title: 'Friends book with a discount', body: 'It comes off their first booking automatically.' },
                { title: 'Your client earns after the visit', body: 'A reward code by email once the friend\'s appointment is completed.' },
            ],
        },
        benefitsTitle: 'A referral program you can trust',
        benefitsIntro: 'Every check happens on our side, so you never have to police it.',
        benefits: [
            { title: 'Give & get', body: 'Reward both people, or just one side.' },
            { title: 'Personal links', body: 'Each client\'s link shows their name to the friend they send.' },
            { title: 'Built-in fraud checks', body: 'No self-referrals, no existing clients, one referral per person.' },
            { title: 'Rewards on completion', body: 'Nothing is earned for cancelled, no-show or refunded visits.' },
            { title: 'Top referrers', body: 'See who sends you the most business.' },
            { title: 'A private rewards page', body: 'Clients see their codes, their referrals and their link.' },
        ],
        faq: [
            ['What counts as a new client?', 'Someone who has never booked with you and isn\'t already on your client list, including clients you imported.'],
            ['Can it be combined with loyalty rewards?', 'No. A booking can use a referral discount or a loyalty reward, not both.'],
            ['Do clients need an account?', 'No. Their link and their private rewards page work without one.'],
            ['Which plan is it on?', `The referral program is ${ON_GROWTH}.`],
        ],
        related: ['/features/loyalty', '/features/client-management', '/features/analytics'],
    },

    'client-management': {
        slug: 'client-management',
        kind: 'feature',
        metaTitle: 'Client Management for Stylists | Client List, History & Ban List | AfroAllure',
        metaDescription: 'Every client, their history and what they have spent in one list. Import your list from a CSV, and ban anyone from booking with you, matched by email and phone.',
        eyebrow: 'Client Management',
        heroTitle: <>Your clients.<br /><em>Your rules.</em></>,
        heroBody: 'Every client, their history and what they\'ve spent in one list, plus the power to ban anyone who shouldn\'t be booking with you.',
        theme: { accent: '#B5523B', hero: 'split-dark' },
        heroVisual: shot('hero', 'laptop', 'The Manage Clientele list'),
        sections: [
            { type: 'pains', style: 'cards' },
            { type: 'rows' },
            { type: 'facts' },
            { type: 'benefits', style: 'checklist' },
            { type: 'steps', style: 'timeline' },
        ],
        painsTitle: 'Some clients aren\'t worth the stress.',
        pains: [
            { title: 'The repeat no-show', body: 'They ghost you, then book again like nothing happened.' },
            { title: 'The disrespectful client', body: 'You\'ve told them no, but your booking page still says yes.' },
            { title: 'Your list is scattered', body: 'Contacts in your phone, history in your DMs, spend in your head.' },
        ],
        solutionTitle: 'One list, and the final say on who books.',
        rows: [
            {
                eyebrow: 'Ban list', title: 'Ban a client in one tap.',
                body: 'Block anyone from booking with you. They\'re matched by email and phone and stopped every time they try, on your booking page and at checkout. All they see is that you\'re not accepting bookings from them.',
                visual: recording('row-1', 'laptop', 'Ban Client, then the Banned List (optionally, a phone shot of "This business is not accepting bookings from you.")'),
            },
            {
                eyebrow: 'One list', title: 'Every client in one place.',
                body: 'Names, emails and phone numbers together. Clients who book join automatically, and you can add, edit or remove anyone.',
                visual: shot('row-2', 'laptop', 'The client table'),
            },
            {
                eyebrow: 'History', title: 'Their full history at a glance.',
                body: 'Every appointment, their last visit and their total spent.',
                visual: shot('row-3', 'laptop', 'Appointments, grouped by client'),
            },
            {
                eyebrow: 'Import', title: 'Bring your list with you.',
                body: 'Upload a CSV from your old booking app or a spreadsheet. We preview it first and skip duplicates.',
                visual: shot('row-4', 'laptop', 'The import preview'),
            },
        ],
        facts: [
            ['1 tap', 'to ban a client'],
            ['Email + phone', 'matching so bans stick'],
            ['CSV', 'import from any spreadsheet'],
        ],
        steps: {
            title: 'Your client list, handled',
            steps: [
                { title: 'Import your list', body: 'A CSV from your old app or a spreadsheet.' },
                { title: 'Clients add themselves', body: 'Everyone who books joins your list.' },
                { title: 'See their history', body: 'Appointments, last visit and total spent.' },
                { title: 'Ban who you need to', body: 'And unban them anytime.' },
            ],
        },
        benefitsTitle: 'Everything about your clients',
        benefitsIntro: 'Your client list is yours. We never sell it.',
        benefits: [
            { title: 'Ban list', body: 'Banned clients can\'t book with you, online or at checkout.' },
            { title: 'Unban anytime', body: 'Remove someone from the Banned List in one tap.' },
            { title: 'Clients added automatically', body: 'Online bookings and appointments you add both join the list.' },
            { title: 'Visit history', body: 'Every appointment and its status, grouped by client.' },
            { title: 'Total spend', body: 'See what each client has spent with you.' },
            { title: 'CSV import', body: 'Preview first; duplicates and rows without contact details are skipped.' },
        ],
        faq: [
            ['Does a banned client know they\'re banned?', 'They see "This business is not accepting bookings from you." when they try to book. Nothing else is sent to them.'],
            ['What if they use a new email?', 'Bans match on email or phone, so a new email with the same phone is still blocked.'],
            ['Can I undo a ban?', 'Yes. Unban them from the Banned List anytime.'],
            ['Is my client list ever shared?', 'No. Your clients are yours, and AfroAllure never sells your data.'],
        ],
        related: ['/features/scheduling', '/features/referrals', '/features/loyalty'],
    },
}
