// The two plans, side by side with a monthly/yearly toggle. Shown in full on
// /pricing; /for-businesses shows a short summary that links there.
// Prices, limits and fees come from features/billing/plans and lib/fees.
'use client'
import { useState } from 'react'
import {
    dollars, GROWTH_MONTHLY_CENTS, GROWTH_YEARLY_CENTS, STARTER_LIMITS, TRIAL_DAYS, YEARLY_FREE_MONTHS,
    YEARLY_FULL_PRICE_CENTS, YEARLY_SAVINGS_CENTS, YEARLY_SAVINGS_PERCENT, yearlyPerMonth, type BillingInterval,
} from '@/features/billing/plans'
import { calculateApplicationFee, FREE_FEE_COPY, INSTANT_PAYOUT_FEE_LABEL, PRO_FEE_COPY } from '@/lib/fees'

const RED = '#FC6161'
// The brand red is too light for small text on light backgrounds (3:1); this
// darker red passes 4.5:1 there. Buttons and large text keep RED.
const RED_TEXT = '#C83737'
const WARM = '#FAF7F2'
const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const SERIF = "'Fraunces', 'Times New Roman', serif"
const SANS = "'Inter', system-ui, sans-serif"
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace"

const Icon = ({ d, size = 22, stroke = 1.6, fill = 'none' }: { d: React.ReactNode; size?: number; stroke?: number; fill?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
        strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {d}
    </svg>
)

const ICONS = {
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    check: <path d="M5 12l5 5L20 7" />,
    spark: <path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3z" fill="currentColor" />,
}

export function PricingPlans({ headingAs: Heading = 'h2' }: { headingAs?: 'h1' | 'h2' }) {
    const [interval, setBillingInterval] = useState<BillingInterval>('year')
    const yearly = interval === 'year'
    const growth = [
        'Unlimited bookings & availability schedules',
        'Automatic email & text reminders, in your own words',
        'Loyalty, referrals & deal codes',
        'Tiered refunds, credit & late-cancellation fees',
        'Personal calendar blocks busy times',
        'Apple Pay, Google Pay, Cash App Pay & Amazon Pay',
        'Every website layout and animation',
        'No-show & late fees on a saved card',
        'Analytics, including clients due for a visit',
        PRO_FEE_COPY,
    ];
    const starter = [
        `${STARTER_LIMITS.bookingsPerMonth} bookings a month`,
        `${STARTER_LIMITS.availabilitySchedules} availability schedule`,
        'Online booking, deposits & card payments',
        'Website builder, deals & smart scheduling',
        'Refund policies & booking agreements',
        'Calendar feed for Google, Apple & Outlook',
        FREE_FEE_COPY,
    ];
    // A worked example for the fee line under the cards: $150 + $30 tip.
    const keepFree = 18000 - calculateApplicationFee(18000, 'FREE', 3000)
    const keepPro = 18000 - calculateApplicationFee(18000, 'PRO', 3000)

    const Check = ({ dark }: { dark?: boolean }) => (
        <span style={{
            width: 18, height: 18, borderRadius: '50%',
            background: dark ? RED : WARM, color: dark ? '#fff' : INK,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
            <Icon d={ICONS.check} size={11} stroke={2.5} />
        </span>
    )

    return (
        <section id="pricing" className="aa-section" style={{ background: WARM, padding: '120px 56px' }}>
            <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                <div style={{ textAlign: 'center', marginBottom: 40 }}>
                    <div style={{
                        fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                        color: RED_TEXT, marginBottom: 22, fontWeight: 600,
                    }}>Pricing</div>
                    <Heading style={{
                        fontFamily: SERIF, fontWeight: 400,
                        fontSize: 'clamp(40px, 5.2vw, 68px)', lineHeight: 1,
                        letterSpacing: '-.025em', margin: '0 0 18px', color: INK,
                    }}>
                        Simple pricing. <em style={{ fontStyle: 'italic' }}>No surprises.</em>
                    </Heading>
                    <p style={{ fontFamily: SANS, fontSize: 16, lineHeight: 1.5, color: MUTED, margin: 0 }}>
                        Try Growth free for {TRIAL_DAYS} days, monthly or yearly. On Growth you pay standard card processing
                        only, with no platform fee. No AfroAllure fee on tips or cash, on any plan.
                    </p>
                </div>

                {/* Monthly / yearly toggle */}
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 40 }}>
                    <div role="tablist" aria-label="Billing period" style={{
                        display: 'inline-flex', background: '#fff', border: `1px solid ${LINE}`, borderRadius: 999, padding: 4,
                    }}>
                        {(['month', 'year'] as const).map(v => (
                            <button key={v} type="button" role="tab" aria-selected={interval === v}
                                onClick={() => setBillingInterval(v)}
                                style={{
                                    fontFamily: SANS, fontSize: 14, fontWeight: 600, border: 'none', cursor: 'pointer',
                                    padding: '10px 20px', borderRadius: 999,
                                    background: interval === v ? INK : 'transparent', color: interval === v ? '#fff' : MUTED,
                                    display: 'inline-flex', alignItems: 'center', gap: 8,
                                }}>
                                {v === 'month' ? 'Monthly' : 'Yearly'}
                                {v === 'year' && (
                                    <span style={{
                                        background: RED, color: '#fff', fontSize: 10, letterSpacing: '.06em',
                                        padding: '3px 8px', borderRadius: 999, fontWeight: 700,
                                    }}>SAVE {YEARLY_SAVINGS_PERCENT}%</span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="aa-pricing-grid" style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 20 }}>
                    {/* GROWTH */}
                    <div className="aa-pricing-card" style={{
                        background: '#fff', borderRadius: 24, padding: '40px 36px',
                        border: `2px solid ${RED}`,
                        boxShadow: '0 30px 80px -30px rgba(252,97,97,.4), 0 0 0 6px rgba(252,97,97,.08)',
                        display: 'flex', flexDirection: 'column', position: 'relative',
                    }}>
                        <span style={{
                            position: 'absolute', top: -14, left: 36,
                            background: RED, color: '#fff',
                            fontFamily: MONO, fontSize: 10, letterSpacing: '.18em', textTransform: 'uppercase',
                            padding: '7px 14px', borderRadius: 999, fontWeight: 700,
                            display: 'inline-flex', alignItems: 'center', gap: 6,
                        }}>
                            <Icon d={ICONS.spark} size={11} fill="currentColor" />
                            {TRIAL_DAYS} days free
                        </span>

                        <div style={{
                            fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                            color: RED_TEXT, marginBottom: 18, fontWeight: 600,
                        }}>Growth</div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                            {yearly && (
                                <span style={{ fontFamily: SERIF, fontSize: 30, color: MUTED, textDecoration: 'line-through', lineHeight: 1 }}>
                                    {dollars(YEARLY_FULL_PRICE_CENTS)}
                                </span>
                            )}
                            <span style={{
                                fontFamily: SERIF, fontSize: 60, fontWeight: 400, color: INK,
                                letterSpacing: '-.03em', lineHeight: 1
                            }}>{dollars(yearly ? GROWTH_YEARLY_CENTS : GROWTH_MONTHLY_CENTS)}</span>
                            <span style={{ fontFamily: SANS, fontSize: 14, color: MUTED, fontWeight: 500 }}>/{yearly ? 'year' : 'month'}</span>
                        </div>
                        <div style={{ fontFamily: SANS, fontSize: 13, color: MUTED, marginTop: 8 }}>
                            {yearly
                                ? <>That&apos;s {yearlyPerMonth()}/mo — <strong style={{ color: INK }}>{YEARLY_FREE_MONTHS} months free</strong>, you save {dollars(YEARLY_SAVINGS_CENTS)}</>
                                : <>Cancel anytime · or {dollars(GROWTH_YEARLY_CENTS)}/yr and save {YEARLY_SAVINGS_PERCENT}%</>}
                        </div>

                        <a href="/register" style={{
                            marginTop: 28, fontFamily: SANS, fontWeight: 600, fontSize: 14,
                            background: RED, color: '#fff', border: 'none',
                            padding: '14px 22px', borderRadius: 999, cursor: 'pointer',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                            textDecoration: 'none',
                        }}>
                            Get started free
                            <Icon d={ICONS.arrow} size={14} stroke={2} />
                        </a>
                        <div style={{ fontFamily: SANS, fontSize: 12, color: MUTED, marginTop: 10, textAlign: 'center' }}>
                            Sign up free, then try Growth for {TRIAL_DAYS} days · no card needed
                        </div>

                        <div style={{
                            fontFamily: MONO, fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase',
                            color: MUTED, margin: '32px 0 16px', fontWeight: 600,
                        }}>Everything included</div>
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {growth.map((f, i) => (
                                <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: SANS, fontSize: 14, color: INK }}>
                                    <Check dark />{f}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* STARTER */}
                    <div className="aa-pricing-card" style={{
                        background: '#fff', borderRadius: 24, padding: '40px 36px',
                        border: `1px solid ${LINE}`, display: 'flex', flexDirection: 'column',
                    }}>
                        <div style={{
                            fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                            color: MUTED, marginBottom: 18, fontWeight: 600,
                        }}>Starter</div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                            <span style={{ fontFamily: SERIF, fontSize: 60, fontWeight: 400, color: INK, letterSpacing: '-.03em', lineHeight: 1 }}>$0</span>
                            <span style={{ fontFamily: SANS, fontSize: 14, color: MUTED, fontWeight: 500 }}>/month</span>
                        </div>
                        <div style={{ fontFamily: SANS, fontSize: 13, color: MUTED, marginTop: 8 }}>
                            Free forever · {FREE_FEE_COPY}
                        </div>

                        <a href="/register" style={{
                            marginTop: 28, fontFamily: SANS, fontWeight: 600, fontSize: 14,
                            background: WARM, color: INK, border: `1.5px solid ${INK}`,
                            padding: '14px 22px', borderRadius: 999, cursor: 'pointer',
                            display: 'inline-block', textDecoration: 'none', textAlign: 'center',
                        }}>Start free</a>
                        <div style={{ fontFamily: SANS, fontSize: 12, color: MUTED, marginTop: 10, textAlign: 'center' }}>
                            Upgrade to Growth whenever you&apos;re ready
                        </div>

                        <div style={{
                            fontFamily: MONO, fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase',
                            color: MUTED, margin: '32px 0 16px', fontWeight: 600,
                        }}>Good for getting started</div>
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {starter.map((f, i) => (
                                <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: SANS, fontSize: 14, color: INK }}>
                                    <Check />{f}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <p style={{ fontFamily: SANS, fontSize: 14, color: INK, lineHeight: 1.6, textAlign: 'center', maxWidth: 640, margin: '32px auto 0' }}>
                    On a $150 appointment with a $30 tip, you keep <strong>{dollars(keepPro)}</strong> on Growth
                    and <strong>{dollars(keepFree)}</strong> on Starter.
                </p>
                <p style={{ fontFamily: SANS, fontSize: 13, color: MUTED, lineHeight: 1.6, textAlign: 'center', maxWidth: 640, margin: '12px auto 0' }}>
                    <strong style={{ color: INK }}>Payouts on every plan:</strong> standard payouts to your bank are free and, on Stripe&apos;s usual schedule, arrive in about 2 business days.
                    Need it now? Instant payouts usually arrive within 30 minutes, any day, Stripe says, for {INSTANT_PAYOUT_FEE_LABEL} of the amount. Always optional.
                </p>
            </div>
        </section>
    );
}
