// AfroAllure — For Businesses Page
// Confident, detailed. A card per feature (each linking to its story page),
// a dark "why" section and simple pricing. No comparisons with other apps.
'use client'
import './forBusinesses.css'
import { useState, useEffect, useRef } from "react";
import LOGO from '../../../public/images/logo_transparent_background.png'
import Image from "next/image";
import { Menu } from "lucide-react";
import { MarketingMenuDesktop, MarketingMenuMobileLinks } from '@/features/marketing/components/MarketingNav';
import '@/features/marketing/components/marketing.css';
import { FEATURE_LINKS, SPECIALTY_LINKS } from '@/features/marketing/menu';
import {
    dollars, GROWTH_MONTHLY_CENTS, GROWTH_YEARLY_CENTS, STARTER_LIMITS, TRIAL_DAYS, YEARLY_FREE_MONTHS,
    YEARLY_FULL_PRICE_CENTS, YEARLY_SAVINGS_CENTS, YEARLY_SAVINGS_PERCENT, yearlyPerMonth, type BillingInterval,
} from '@/features/billing/plans';
import { calculateApplicationFee, FREE_FEE_COPY, INSTANT_PAYOUT_FEE_LABEL, PRO_FEE_COPY } from '@/lib/fees';
import { slotMedia, type SlotName } from '@/features/marketing/media';
import { RealMedia } from '@/features/marketing/components/VisualSlot';
import { MediaPlaceholder } from '@/features/marketing/components/MediaPlaceholder';


const RED = '#FC6161';
const DARK = '#0F0E0E';
const DARKER = '#272635';
const WARM = '#FAF7F2';
const GOLD = '#C9974A';
const INK = '#1A1818';
const MUTED = '#6F6863';
const LINE = '#E8E2D6';

const SERIF = "'Fraunces', 'Times New Roman', serif";
const SANS = "'Inter', system-ui, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";





const Icon = ({ d, size = 22, stroke = 1.6, fill = 'none' }: any) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
        strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
        {typeof d === 'string' ? <path d={d} /> : d}
    </svg>
);

const ICONS = {
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    check: <path d="M5 12l5 5L20 7" />,
    star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z" fill="currentColor" />,
    spark: <path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3z" fill="currentColor" />,
    shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />,
    crown: <path d="M3 9l3 8h12l3-8-5 3-4-6-4 6-5-3z" />,
    lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
};

// ─────────────────────────────────────────────────────────────
// MOBILE NAV
// ─────────────────────────────────────────────────────────────
function MobileNav({ isLoggedIn }: { isLoggedIn: boolean }) {
    const [open, setOpen] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', handler)
        return () => document.removeEventListener('mousedown', handler)
    }, [open])

    return (
        <div ref={ref} className="aa-mobile-nav" style={{
            position: 'sticky', top: 0, zIndex: 100,
            backgroundColor: DARK, borderBottom: '1px solid rgba(250,247,242,.08)',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 22px' }}>
                <Image src={LOGO} alt="AfroAllure" width={130} style={{ filter: 'brightness(0) invert(1)' }} />
                <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: WARM, display: 'flex' }}>
                    <Menu size={24} />
                </button>
            </div>
            {open && (
                <div style={{ background: '#1A1818', borderBottom: '1px solid rgba(250,247,242,.08)' }}>
                    <MarketingMenuMobileLinks onNavigate={() => setOpen(false)} />
                    {isLoggedIn ? (
                        <div style={{ padding: '16px 24px' }}>
                            <a href="/dashboard" onClick={() => setOpen(false)} style={{
                                display: 'block', textAlign: 'center',
                                background: 'rgba(250,247,242,.1)', color: WARM,
                                border: '1.5px solid rgba(250,247,242,.2)',
                                fontFamily: SANS, fontWeight: 600, fontSize: 15,
                                padding: '14px', borderRadius: 999, textDecoration: 'none',
                            }}>Dashboard →</a>
                        </div>
                    ) : (
                        <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <a href="/login" onClick={() => setOpen(false)} style={{
                                display: 'block', textAlign: 'center',
                                background: 'transparent', color: WARM,
                                border: '1.5px solid rgba(250,247,242,.3)',
                                fontFamily: SANS, fontWeight: 600, fontSize: 15,
                                padding: '13px', borderRadius: 999, textDecoration: 'none',
                            }}>Login</a>
                            <a href="/register" onClick={() => setOpen(false)} style={{
                                display: 'block', textAlign: 'center',
                                background: RED, color: '#fff',
                                fontFamily: SANS, fontWeight: 600, fontSize: 15,
                                padding: '14px', borderRadius: 999, textDecoration: 'none',
                            }}>Register</a>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────
// NAV
// ─────────────────────────────────────────────────────────────
function Nav({ dark = false, isLoggedIn = false }: { dark?: boolean; isLoggedIn?: boolean }) {
    return (
        <nav className="aa-nav" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '22px 56px',
            borderBottom: `1px solid ${dark ? 'rgba(250,247,242,.08)' : LINE}`,
            background: dark ? 'transparent' : WARM,
            position: 'relative', zIndex: 5,
        }}>
            <a style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <div>
                    <Image style={{ filter: 'brightness(0) invert(1)' }}
                        src={LOGO} alt="logo-img" width={150} />
                </div>
            </a>
            <MarketingMenuDesktop dark={dark} />
            {isLoggedIn ? (
                <a href="/dashboard" style={{
                    fontFamily: SANS, fontWeight: 600, fontSize: 13,
                    color: WARM, border: `1.5px solid rgba(250,247,242,.5)`,
                    padding: '9px 18px', borderRadius: 999, background: 'transparent', textDecoration: 'none',
                }}>
                    Dashboard →
                </a>
            ) : (
                <div style={{ display: 'flex', gap: 10 }}>
                    <a href="/login" style={{
                        fontFamily: SANS, fontWeight: 600, fontSize: 13,
                        color: WARM, border: `1.5px solid rgba(250,247,242,.5)`,
                        padding: '9px 18px', borderRadius: 999, background: 'transparent', textDecoration: 'none',
                    }}>
                        Login
                    </a>
                    <a href="/register" style={{
                        fontFamily: SANS, fontWeight: 600, fontSize: 13,
                        color: '#fff', background: RED,
                        padding: '11px 18px', borderRadius: 999, textDecoration: 'none',
                    }}>
                        Register
                    </a>
                </div>
            )}
        </nav>
    );
}

// ─────────────────────────────────────────────────────────────
// HERO — confident, direct, dark with hair-texture vibe
// ─────────────────────────────────────────────────────────────
function Hero({ isLoggedIn }: { isLoggedIn: boolean }) {
    return (
        <section style={{
            background: DARK, color: WARM, position: 'relative', overflow: 'hidden',
        }}>
            {/* Texture suggestion: large radial + concentric arcs */}
            <div style={{
                position: 'absolute', inset: 0,
                background: `
            radial-gradient(ellipse 60% 80% at 85% 30%, rgba(252,97,97,.18), transparent 60%),
            radial-gradient(ellipse 80% 60% at 10% 90%, rgba(201,151,74,.14), transparent 55%)
          `,
                pointerEvents: 'none',
            }} />
            {/* Coil pattern lines */}
            <svg viewBox="0 0 1200 600" preserveAspectRatio="xMaxYMid slice"
                style={{
                    position: 'absolute', right: -100, top: 60, width: 800, height: 600,
                    opacity: .15, pointerEvents: 'none'
                }}>
                {[...Array(14)].map((_, i) => (
                    <circle key={i} cx="900" cy="320" r={40 + i * 22}
                        fill="none" stroke={i % 3 === 0 ? GOLD : WARM} strokeWidth={i % 3 === 0 ? 1.2 : .6} />
                ))}
            </svg>

            <div className="aa-desktop-nav"><Nav dark isLoggedIn={isLoggedIn} /></div>

            <div className="aa-hero-inner" style={{
                maxWidth: 1240, margin: '0 auto', padding: '88px 56px 120px',
                position: 'relative', zIndex: 2,
            }}>
                <div style={{
                    fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                    color: 'rgba(250,247,242,.6)', marginBottom: 28,
                }}>
                    <span style={{ color: GOLD }}>For independent</span> · stylists · barbers · braiders
                </div>

                <h1 style={{
                    fontFamily: SERIF, fontWeight: 400,
                    fontSize: 'clamp(56px, 8vw, 112px)', lineHeight: .95,
                    letterSpacing: '-.04em', margin: 0, color: WARM,
                    maxWidth: 1100, textWrap: 'balance',
                }}>
                    Get discovered.<br />
                    Get booked.<br />
                    Get <em style={{ fontStyle: 'italic', color: RED }}>paid.</em>
                </h1>

                <p style={{
                    fontFamily: SANS, fontSize: 19, lineHeight: 1.5,
                    color: 'rgba(250,247,242,.78)',
                    margin: '36px 0 44px', maxWidth: 580, fontWeight: 400,
                }}>
                    AfroAllure gives Black beauty professionals one place to book, get paid,
                    build their brand and keep clients coming back.
                </p>

                <div className="aa-hero-cta" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                    <a href="/register" style={{
                        fontFamily: SANS, fontWeight: 600, fontSize: 15,
                        background: RED, color: '#fff', border: 'none',
                        padding: '15px 24px', borderRadius: 999, cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: 8,
                        textDecoration: 'none',
                    }}>
                        Start Free
                        <Icon d={ICONS.arrow} size={16} stroke={2} />
                    </a>
                    <a href="#pricing" style={{
                        fontFamily: SANS, fontWeight: 600, fontSize: 15,
                        background: 'transparent', color: WARM,
                        border: '1.5px solid rgba(250,247,242,.4)',
                        padding: '13.5px 22px', borderRadius: 999, cursor: 'pointer',
                        textDecoration: 'none',
                    }}>
                        See Pricing
                    </a>
                </div>

                <div style={{ marginTop: 72, maxWidth: 980 }}>
                    <Slot slot="hero" media="recording" frame="laptop"
                        description="A 15–20 second tour: the dashboard, the website, then a client paying" />
                </div>
            </div>
        </section>
    );
}

// ─────────────────────────────────────────────────────────────
// FEATURES — one card per feature, each linking to its story page
// ─────────────────────────────────────────────────────────────

/** Real media from SLOT_MEDIA ('for-businesses:<slot>') when added, otherwise a labelled placeholder. */
function Slot({ slot, media, frame, description, compact }: {
    slot: SlotName; media: 'screenshot' | 'recording'; frame: 'laptop' | 'phone'; description: string; compact?: boolean
}) {
    const m = slotMedia('for-businesses', slot)
    if (m) return <RealMedia m={m} />
    return <MediaPlaceholder media={media} frame={frame} description={description} slotKey={`for-businesses:${slot}`} compact={compact} />
}

const FEATURE_CARDS: { slug: string; slot: SlotName; name: string; line: string; shot: string }[] = [
    { slug: 'scheduling', slot: 'bento-scheduling', name: 'Scheduling & Appointments', line: 'Require a deposit and the appointment confirms itself when it’s paid.', shot: 'The calendar with a Pending and a Confirmed appointment' },
    { slug: 'website-builder', slot: 'bento-website-builder', name: 'Website Builder', line: 'A booking site in your colors, fonts and logo.', shot: 'One of the sites you built' },
    { slug: 'payments', slot: 'bento-payments', name: 'Accepting Payments', line: 'Pay links that send themselves at the end of every appointment.', shot: 'The pay page with tip options' },
    { slug: 'analytics', slot: 'bento-analytics', name: 'Analytics', line: 'See what you earn and who’s due back.', shot: 'The revenue chart' },
    { slug: 'smart-pricing', slot: 'bento-smart-pricing', name: 'Smart Pricing', line: 'Price by size and length, checked against your hourly rate.', shot: 'The size × length price grid' },
    { slug: 'reminders', slot: 'bento-reminders', name: 'Reminders', line: 'Email and text reminders, plus rebook nudges.', shot: 'A text reminder on a phone' },
    { slug: 'loyalty', slot: 'bento-loyalty', name: 'Loyalty Program', line: 'A punch card that fills itself in.', shot: 'The "You earned a reward" email' },
    { slug: 'referrals', slot: 'bento-referrals', name: 'Client Referral Program', line: 'Clients share a link, friends save, everyone wins.', shot: 'The "sent you here" banner on the booking page' },
    { slug: 'client-management', slot: 'bento-client-management', name: 'Client Management', line: 'Your client list, with a ban list built in.', shot: 'The client table' },
]

function Features() {
    return (
        <section id="features" className="aa-section" style={{ background: WARM, padding: '120px 56px' }}>
            <div style={{ maxWidth: 1240, margin: '0 auto' }}>
                <div className="aa-features-header" style={{
                    display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
                    gap: 48, marginBottom: 56, flexWrap: 'wrap',
                }}>
                    <div>
                        <div style={{
                            fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                            color: RED, marginBottom: 24, fontWeight: 600,
                        }}>Features</div>
                        <h2 style={{
                            fontFamily: SERIF, fontWeight: 400,
                            fontSize: 'clamp(38px, 4.8vw, 60px)', lineHeight: 1.02,
                            letterSpacing: '-.025em', margin: 0, color: INK,
                            maxWidth: 720, textWrap: 'balance',
                        }}>
                            Everything you need to run a<br />
                            <em style={{ fontStyle: 'italic' }}>modern beauty business.</em>
                        </h2>
                    </div>
                    <p style={{
                        fontFamily: SANS, fontSize: 15, lineHeight: 1.6, color: MUTED,
                        maxWidth: 360, margin: 0, fontWeight: 400,
                    }}>
                        Nine tools that work together, from the first booking to the next one.
                    </p>
                </div>

                <div className="aa-mkt-grid3">
                    {FEATURE_CARDS.map(f => (
                        <a key={f.slug} href={`/features/${f.slug}`} style={{
                            background: '#fff', border: `1px solid ${LINE}`, borderRadius: 24, padding: 22,
                            display: 'flex', flexDirection: 'column', gap: 18, textDecoration: 'none', color: INK,
                        }}>
                            <Slot slot={f.slot} media="screenshot" frame="laptop" description={f.shot} compact />
                            <div>
                                <div style={{ fontFamily: SERIF, fontSize: 23, fontWeight: 500, letterSpacing: '-.015em', marginBottom: 8 }}>{f.name}</div>
                                <div style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.55, color: MUTED }}>{f.line}</div>
                            </div>
                            <span style={{ marginTop: 'auto', fontFamily: SANS, fontSize: 14, fontWeight: 600, color: RED, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                See how it works <Icon d={ICONS.arrow} size={14} stroke={2} />
                            </span>
                        </a>
                    ))}
                </div>
            </div>
        </section>
    );
}

// ─────────────────────────────────────────────────────────────
// WHY AFROALLURE — dark
// ─────────────────────────────────────────────────────────────
function WhyAfroAllure() {
    const points = [
        {
            n: '01',
            t: 'Built for Black beauty, not adapted for it',
            d: `When the platform is built around your specialties from day one — knotless,
            locs, silk press, kids' styles, barbering — your services aren't an afterthought
            tucked into a generic dropdown. The defaults work for you, the templates look
            like you, and the discovery filters reflect what your clients actually search for.`,
        },
        {
            n: '02',
            t: 'You own your clients — we never sell your data',
            d: `Your client list is yours. Your booking history is yours. Export it any time,
            in any format, and take it anywhere. We don't monetize introductions to your
            own clients, we don't gate communication, and we don't treat your customer
            relationships as inventory we can resell to the highest bidder.`,
        },
        {
            n: '03',
            t: 'Business-first, not marketplace-first',
            d: `The directory is a benefit you receive, not the product we sell. AfroAllure
            is built so you can run a complete business on it — even if no one ever
            discovers you through us. Your booking page, your payments, your client
            management, your analytics. The marketplace is the cherry, not the cake.`,
        },
    ];

    return (
        <section className="aa-section" style={{ background: DARKER, color: WARM, padding: '120px 56px' }}>
            <div style={{ maxWidth: 1240, margin: '0 auto' }}>
                <div style={{
                    fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                    color: 'rgba(250,247,242,.5)', marginBottom: 24,
                }}>
                    <span style={{ color: GOLD }}>Difference</span> &nbsp; positioning
                </div>
                <h2 style={{
                    fontFamily: SERIF, fontWeight: 400,
                    fontSize: 'clamp(48px, 6.5vw, 88px)', lineHeight: .98,
                    letterSpacing: '-.03em', margin: '0 0 80px', color: WARM,
                }}>
                    Why <em style={{ fontStyle: 'italic' }}>AfroAllure?</em>
                </h2>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    {points.map((p, i) => (
                        <div key={i} className="aa-why-row" style={{
                            display: 'grid', gridTemplateColumns: '120px 1.5fr 2fr', gap: 48,
                            padding: '40px 0',
                            borderTop: '1px solid rgba(250,247,242,.12)',
                            alignItems: 'start',
                        }}>
                            <div style={{
                                fontFamily: MONO, fontSize: 12, letterSpacing: '.16em',
                                color: GOLD, fontWeight: 700, paddingTop: 8,
                            }}>{p.n}</div>
                            <div style={{
                                fontFamily: SERIF, fontSize: 28, fontWeight: 500,
                                letterSpacing: '-.02em', lineHeight: 1.05, color: WARM,
                                textWrap: 'balance',
                            }}>{p.t}</div>
                            <p className="aa-why-desc" style={{
                                fontFamily: SANS, fontSize: 16, lineHeight: 1.6,
                                color: 'rgba(250,247,242,.72)', margin: 0, fontWeight: 400,
                                textWrap: 'pretty',
                            }}>{p.d}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

// ─────────────────────────────────────────────────────────────
// PRICING
// ─────────────────────────────────────────────────────────────
function Pricing() {
    const [interval, setBillingInterval] = useState<BillingInterval>('year')
    const yearly = interval === 'year'
    const growth = [
        'Unlimited bookings & availability schedules',
        'Analytics, including clients due for a visit',
        'Loyalty program & client referral program',
        'Apple Pay, Google Pay, Cash App Pay & Amazon Pay',
        'Every website layout and animation',
        'No-show & late fees on a saved card',
        'SMS Reminders add-on available',
        PRO_FEE_COPY,
    ];
    const starter = [
        `${STARTER_LIMITS.bookingsPerMonth} bookings a month`,
        `${STARTER_LIMITS.availabilitySchedules} availability schedule`,
        'Online booking, deposits & card payments',
        'Website builder',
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
                        color: RED, marginBottom: 22, fontWeight: 600,
                    }}>Pricing</div>
                    <h2 style={{
                        fontFamily: SERIF, fontWeight: 400,
                        fontSize: 'clamp(40px, 5.2vw, 68px)', lineHeight: 1,
                        letterSpacing: '-.025em', margin: '0 0 18px', color: INK,
                    }}>
                        Simple pricing. <em style={{ fontStyle: 'italic' }}>No surprises.</em>
                    </h2>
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
                            color: RED, marginBottom: 18, fontWeight: 600,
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
                    <strong style={{ color: INK }}>Payouts on every plan:</strong> standard payouts to your bank are free and usually arrive in 2 business days.
                    Need it now? Instant payouts arrive in about 30 minutes, any day, for {INSTANT_PAYOUT_FEE_LABEL} of the amount. Always optional.
                </p>
            </div>
        </section>
    );
}

// ─────────────────────────────────────────────────────────────
// FINAL CTA — dark
// ─────────────────────────────────────────────────────────────
function FinalCTA() {
    return (
        <section className="aa-section" style={{ background: DARK, color: WARM, padding: '120px 56px', position: 'relative', overflow: 'hidden' }}>
            <div style={{
                position: 'absolute', inset: 0,
                background: `radial-gradient(ellipse 60% 80% at 50% 100%, rgba(252,97,97,.18), transparent 60%)`,
                pointerEvents: 'none',
            }} />
            <div style={{ maxWidth: 900, margin: '0 auto', textAlign: 'center', position: 'relative' }}>
                <div style={{
                    fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase',
                    color: 'rgba(250,247,242,.5)', marginBottom: 28,
                }}>
                    <span style={{ color: RED }}>Free</span> &nbsp; for {TRIAL_DAYS} days
                </div>
                <h2 style={{
                    fontFamily: SERIF, fontWeight: 400,
                    fontSize: 'clamp(46px, 6vw, 84px)', lineHeight: .98, letterSpacing: '-.03em',
                    margin: 0, color: WARM, textWrap: 'balance',
                }}>
                    Try Growth free<br />
                    <em style={{ fontStyle: 'italic', color: GOLD }}>for {TRIAL_DAYS} days.</em>
                </h2>
                <p style={{
                    fontFamily: SANS, fontSize: 17, lineHeight: 1.55,
                    color: 'rgba(250,247,242,.75)',
                    margin: '24px auto 40px', maxWidth: 560, fontWeight: 400,
                }}>
                    Every Growth feature, free for your first {TRIAL_DAYS} days. Then {dollars(GROWTH_MONTHLY_CENTS)}/mo or
                    {' '}{dollars(GROWTH_YEARLY_CENTS)}/yr, or stay on the free Starter plan.
                </p>

                <a href="/register" style={{
                    fontFamily: SANS, fontWeight: 600, fontSize: 16,
                    background: RED, color: '#fff', border: 'none',
                    padding: '17px 30px', borderRadius: 999, cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 10,
                    textDecoration: 'none',
                }}>
                    Start free trial
                    <Icon d={ICONS.arrow} size={16} stroke={2} />
                </a>

                <div style={{
                    marginTop: 24, fontFamily: SANS, fontSize: 13,
                    color: 'rgba(250,247,242,.55)',
                }}>
                    Monthly or yearly · Cancel anytime · No credit card to start
                </div>
            </div>
        </section>
    );
}

// ─────────────────────────────────────────────────────────────
// FOOTER (same as landing)
// ─────────────────────────────────────────────────────────────
function Footer() {
    return (
        <footer className="aa-section" style={{
            background: DARK, color: WARM, padding: '64px 56px 48px',
            borderTop: '1px solid rgba(250,247,242,.08)'
        }}>
            <div className="aa-footer-grid" style={{
                maxWidth: 1240, margin: '0 auto',
                display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr 1fr', gap: 48,
                paddingBottom: 48, borderBottom: '1px solid rgba(250,247,242,.1)',
            }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 16 }}>
                        <div>
                            <Image style={{ filter: 'brightness(0) invert(1)' }}
                                src={LOGO} alt="logo-img" width={150} />
                        </div>
                    </div>
                    <p style={{
                        fontFamily: SERIF, fontSize: 18, color: 'rgba(250,247,242,.7)',
                        margin: 0, fontStyle: 'italic', maxWidth: 320, lineHeight: 1.4
                    }}>
                        The platform Black beauty was waiting for.
                    </p>
                </div>
                <div>
                    <div style={{
                        fontFamily: MONO, fontSize: 10, letterSpacing: '.16em',
                        textTransform: 'uppercase', color: 'rgba(250,247,242,.5)', marginBottom: 18
                    }}>Platform</div>
                    <ul style={{
                        listStyle: 'none', padding: 0, margin: 0,
                        display: 'flex', flexDirection: 'column', gap: 12, fontFamily: SANS, fontSize: 14
                    }}>
                        {FEATURE_LINKS.map(l => (
                            <li key={l.href}><a href={l.href} style={{ color: 'rgba(250,247,242,.85)', textDecoration: 'none' }}>{l.label}</a></li>
                        ))}
                        <li><a href="#pricing" style={{ color: 'rgba(250,247,242,.85)', textDecoration: 'none' }}>Pricing</a></li>
                        <li><a href="/register" style={{ color: 'rgba(250,247,242,.85)', textDecoration: 'none' }}>Register</a></li>
                    </ul>
                </div>
                <div>
                    <div style={{
                        fontFamily: MONO, fontSize: 10, letterSpacing: '.16em',
                        textTransform: 'uppercase', color: 'rgba(250,247,242,.5)', marginBottom: 18
                    }}>Who it&apos;s for</div>
                    <ul style={{
                        listStyle: 'none', padding: 0, margin: 0,
                        display: 'flex', flexDirection: 'column', gap: 12, fontFamily: SANS, fontSize: 14
                    }}>
                        {SPECIALTY_LINKS.map(l => (
                            <li key={l.href}><a href={l.href} style={{ color: 'rgba(250,247,242,.85)', textDecoration: 'none' }}>{l.label}</a></li>
                        ))}
                    </ul>
                </div>
                <div>
                    <div style={{
                        fontFamily: MONO, fontSize: 10, letterSpacing: '.16em',
                        textTransform: 'uppercase', color: 'rgba(250,247,242,.5)', marginBottom: 18
                    }}>Reach us</div>
                    <ul style={{
                        listStyle: 'none', padding: 0, margin: 0,
                        display: 'flex', flexDirection: 'column', gap: 12, fontFamily: SANS, fontSize: 14
                    }}>
                        <li><a href="https://instagram.com/afroallure_" style={{ color: 'rgba(250,247,242,.85)' }}>Instagram</a></li>
                        <li><a href="mailto:abijahnesbitt@afroallure.co" style={{ color: 'rgba(250,247,242,.85)' }}>abijahnesbitt@afroallure.co</a></li>
                    </ul>
                </div>
            </div>
            <div className="aa-footer-bottom" style={{
                maxWidth: 1240, margin: '0 auto', paddingTop: 24,
                display: 'flex', justifyContent: 'space-between',
                fontFamily: MONO, fontSize: 11, color: 'rgba(250,247,242,.4)',
                letterSpacing: '.08em',
            }}>
                <span>© 2026 AfroAllure, Inc.</span>
                <span>Made with care · Florida &amp; everywhere</span>
            </div>
        </footer>
    );
}

// ─────────────────────────────────────────────────────────────
// PAGE EXPORT
// ─────────────────────────────────────────────────────────────
function AfroAllureBusiness({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
    useEffect(() => {
        const cleanup = () => {
            document.body.style.pointerEvents = ''
            document.body.removeAttribute('data-scroll-locked')
            document.body.removeAttribute('aria-hidden')
        }
        const handlePageShow = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload() }
        window.addEventListener('pageshow', handlePageShow)
        cleanup()
        return () => window.removeEventListener('pageshow', handlePageShow)
    }, [])

    return (
        <div className="aa-business-root" style={{ background: WARM, color: INK, fontFamily: SANS, width: '100%' }}>
            <MobileNav isLoggedIn={isLoggedIn} />
            <Hero isLoggedIn={isLoggedIn} />
            <Features />
            <WhyAfroAllure />
            <Pricing />
            <FinalCTA />
            <Footer />
        </div>
    );
}
export default AfroAllureBusiness;
