// What each plan includes, feature by feature: the /pricing comparison table.
// Keep in step with the gates in the code (search "comes with Growth" /
// "part of the Growth plan") and with the Terms.

import { SMS_MONTHLY_TEXTS, STARTER_LIMITS } from './plans'
import { FREE_FEE_LABEL, STRIPE_PROCESSING_LABEL } from '@/lib/fees'

/** true = included, false = not included, a string = included with that note. */
export type PlanCell = boolean | string

export interface PlanRow { feature: string; starter: PlanCell; growth: PlanCell }
export interface PlanGroup { title: string; rows: PlanRow[] }

export const PLAN_BREAKDOWN: PlanGroup[] = [
    {
        title: 'Booking',
        rows: [
            { feature: 'Bookings', starter: `${STARTER_LIMITS.bookingsPerMonth} a month`, growth: 'Unlimited' },
            { feature: 'Availability schedules', starter: String(STARTER_LIMITS.availabilitySchedules), growth: 'Unlimited' },
            { feature: 'Booking page and website builder', starter: true, growth: true },
            { feature: 'Every website layout and animation', starter: false, growth: true },
            { feature: 'Services priced by options (size, length…), supplies, add-ons and categories', starter: true, growth: true },
            { feature: 'Accept or decline each booking yourself (without a deposit)', starter: true, growth: true },
            { feature: 'Booking agreements, with a record of what each client agreed to', starter: true, growth: true },
        ],
    },
    {
        title: 'Scheduling',
        rows: [
            { feature: 'Smart start times that avoid unbookable gaps, breaks and rest between appointments', starter: true, growth: true },
            { feature: 'Daily, weekly and monthly booking limits', starter: true, growth: true },
            { feature: '"Always offer" times and long-style rules', starter: false, growth: true },
            { feature: 'Your bookings in Google, Apple or Outlook Calendar', starter: true, growth: true },
            { feature: 'Busy times from your personal calendar block bookings', starter: false, growth: true },
            { feature: 'Clients add their appointment to their calendar', starter: true, growth: true },
        ],
    },
    {
        title: 'Payments',
        rows: [
            { feature: 'Fee per online payment', starter: `${FREE_FEE_LABEL}, card processing included`, growth: `Card processing only (${STRIPE_PROCESSING_LABEL}), no platform fee` },
            { feature: 'Deposits and card payments', starter: true, growth: true },
            { feature: 'Apple Pay, Google Pay, Cash App Pay and Amazon Pay', starter: false, growth: true },
            { feature: 'Optional processing fee paid by clients, shown before they book', starter: true, growth: true },
            { feature: 'No-show fee kept from the deposit', starter: true, growth: true },
            { feature: 'No-show and late fees charged to a card saved at booking, without a deposit', starter: false, growth: true },
            { feature: 'No AfroAllure fee on tips or cash', starter: true, growth: true },
        ],
    },
    {
        title: 'Policies',
        rows: [
            { feature: 'Refund policy presets with automatic refunds when clients cancel', starter: true, growth: true },
            { feature: 'Tiered refunds, credit instead of cash, keeping a processing fee, late-cancellation fee', starter: false, growth: true },
        ],
    },
    {
        title: 'Clients and marketing',
        rows: [
            { feature: 'Deals on services, options or a category', starter: true, growth: true },
            { feature: 'Deal codes, new-client deals, day and time windows, usage limits', starter: false, growth: true },
            { feature: 'Loyalty rewards and client referrals', starter: false, growth: true },
            { feature: 'Rebook reminders and waitlist', starter: false, growth: true },
            { feature: 'Openings graphics to share', starter: true, growth: 'Plus Month, Spotlight and photo backgrounds' },
            { feature: 'Analytics, including clients due for a visit', starter: false, growth: true },
        ],
    },
    {
        title: 'Messages',
        rows: [
            { feature: 'Confirmation, reschedule and cancellation emails to clients', starter: true, growth: true },
            { feature: 'Booking alerts to you', starter: true, growth: true },
            { feature: 'Automatic reminders to clients and to you', starter: false, growth: true },
            { feature: 'Your own wording for client emails and texts', starter: false, growth: true },
            { feature: 'Text messages for confirmations, reminders and payment links', starter: false, growth: `${SMS_MONTHLY_TEXTS} texts a month included` },
        ],
    },
]
