// The marketing site's menu: one page per specialty and per feature. Page
// content lives in ./specialties.tsx, ./beauty.tsx and ./features.tsx.

export interface MenuLink { label: string; href: string; blurb?: string; /** Column heading in a multi-column dropdown. */ column?: string }
export interface MenuGroup { label: string; links: MenuLink[] }

export const SPECIALTY_LINKS: MenuLink[] = [
    { label: 'Braiders', href: '/for/braiders', blurb: 'Size × length pricing, hair, prep', column: 'Hair' },
    { label: 'Locticians', href: '/for/locticians', blurb: 'Retwists, starters, rebook cycles', column: 'Hair' },
    { label: 'Natural hair & silk press', href: '/for/natural-hair', blurb: 'Pricing by length, waitlist', column: 'Hair' },
    { label: 'Wigs & sew-ins', href: '/for/wigs-and-installs', blurb: 'Closures, frontals, hair notes', column: 'Hair' },
    { label: 'Nail techs', href: '/for/nails', blurb: 'Shape × length, art, fills', column: 'Beauty' },
    { label: 'Lash artists', href: '/for/lashes', blurb: 'Full sets, fills, prep', column: 'Beauty' },
    { label: 'Brow artists', href: '/for/brows', blurb: 'Lamination, tint, touch-ups', column: 'Beauty' },
    { label: 'Makeup artists', href: '/for/makeup', blurb: 'Event and bridal deposits', column: 'Beauty' },
]

export const FEATURE_LINKS: MenuLink[] = [
    { label: 'Scheduling & Appointments', href: '/features/scheduling', blurb: 'Deposits that confirm themselves', column: 'Get booked' },
    { label: 'Website Builder', href: '/features/website-builder', blurb: 'Your colors, fonts, logo and layout', column: 'Get booked' },
    { label: 'Smart Pricing', href: '/features/smart-pricing', blurb: 'Size × length, checked against your rate', column: 'Get booked' },
    { label: 'Reminders', href: '/features/reminders', blurb: 'Email, text and rebook reminders', column: 'Get booked' },
    { label: 'Accepting Payments', href: '/features/payments', blurb: 'Deposits, pay links, tips, payouts', column: 'Get paid & grow' },
    { label: 'Analytics', href: '/features/analytics', blurb: 'Your numbers, and who’s due back', column: 'Get paid & grow' },
    { label: 'Loyalty Program', href: '/features/loyalty', blurb: 'Rewards by visits or spend', column: 'Keep clients' },
    { label: 'Client Referral Program', href: '/features/referrals', blurb: 'Clients bring their friends', column: 'Keep clients' },
    { label: 'Client Management', href: '/features/client-management', blurb: 'Your list, history and a ban list', column: 'Keep clients' },
]

export const MARKETING_MENU: MenuGroup[] = [
    { label: 'Features', links: FEATURE_LINKS },
    { label: 'Who it’s for', links: SPECIALTY_LINKS },
]

export const PRICING_HREF = '/for-businesses#pricing'
