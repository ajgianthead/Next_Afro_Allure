'use client'

import { parseProcessingFee, processingFeeCents, processingFeeProblem, showsAllInPrices, type ProcessingFee } from '@/features/deals/processingFee'
import { endPayEnabled } from '@/features/stripe/balance'
import { feeTierFor } from '@/lib/fees'
import { effectivePlanType } from '@/lib/beta'
import { parseNoShowFee, type NoShowFee } from '@/features/noShowFees/noShowFee'
import { describeLateFee, parseLateFee, type LateFee } from '@/features/lateFees/lateFee'
import { CircularProgress, CssVarsProvider } from '@mui/joy'
import { Info, Check, Lock } from 'lucide-react'
import { BookingSettingsTour } from '@/features/tour/tours/BookingSettingsTour'
import React, { useState } from 'react'
import { handleBookingSettings } from './actions'
import Stripe from 'stripe'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useUpgrade } from '@/features/billing/components/UpgradeDialog'
import { useRouter } from 'next/navigation'
import { dollars, GROWTH_MONTHLY_CENTS, TRIAL_DAYS } from '@/features/billing/plans'
import { BookingWindowSettings } from '@/features/automatedBooking/components/BookingWindowSettings'
import { bookAheadParts, bookingWindowProblem, parseBookingWindow, type BookingWindow } from '@/features/automatedBooking/bookingWindow'
import { DateTime } from 'luxon'
import { RefundPolicySettings } from '@/features/refunds/components/RefundPolicySettings'
import { parseRefundPolicy, refundPolicySaveProblem, type RefundPolicy } from '@/features/refunds/policy'
import { AgreementSettingsEditor } from '@/features/agreements/components/AgreementSettingsEditor'
import { parseAgreementSettings, type AgreementSettings } from '@/features/agreements/agreements'
import { calculateDeposit } from '@/features/services/pricing'
import { SchedulingSettings, type PreviewAvailability } from '@/features/availability/components/SchedulingSettings'
import { parseScheduling, schedulingProblem, type BookableService, type SchedulingSettings as Scheduling } from '@/features/availability/scheduling'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'
const BRAND = {
    black: '#0F0E0E',
    cream: '#FAF7F2',
    red: '#FC6161',
    gold: '#C9974A',
    dark: '#1A1818',
    warm: '#6F6863',
    sand: '#E8E2D6',
}

enum Level { LIGHT = "light", MODERATE = "moderate", STRICT = 'strict' }
enum Type { FLAT = "flat", PERCENT = "percent" }

export interface BookingSettings {
    deposit: {
        enabled: boolean;
        settings: { type: Type; value: number; subtraction: boolean }
    };
    lateFee: LateFee;
    noShowPolicy: { enabled: boolean; level?: Level }
    /** Charged to the card saved with the deposit. Undefined until the database has the column. */
    noShowFee?: NoShowFee;
    rescheduleLimit: string;
    rescheduleDayLimit: string;
    cancelDayLimit: string;
    importantInfo: string;
    readBeforeBooking: string;
    /** Refund & cancellation policy; null = refunds by hand. */
    refundPolicy: RefundPolicy | null;
    /** What clients agree to at booking. */
    agreements: AgreementSettings;
    /** Start times, day rules, limits and rest (src/features/availability/scheduling.ts). */
    scheduling: Scheduling;
    bookAheadValue: string
    /** When clients can book (bookingWindow.ts). */
    bookingWindow?: BookingWindow
    /** Optional processing fee (src/features/deals/processingFee.ts). Undefined until the database has the column. */
    processingFee?: ProcessingFee
    /** Accept or decline each online booking. Undefined until the database has the column. */
    manualApproval?: boolean
    /** Payment links and QR codes for what's left to pay (src/features/stripe/balance.ts). */
    endOfAppointmentPay: boolean
}

interface PageProps {
    businessUser: Business,
    policyData: {
        book_ahead_value: string;
        business: string;
        cancel_day_limit: number | null;
        created_at: string;
        deposit: any;
        id: string;
        important_info: string | null;
        late_fee: any;
        no_show: any;
        no_show_fee?: any;
        refund_policy?: any;
        agreements?: any;
        scheduling?: any;
        processing_fee?: any;
        read_before_booking: string | null;
        reschedule_day_limit: number | null;
        reschedule_limit: number | null;
        updated_at: string;
    },
    paymentConfig?: any
    /** Services and availabilities, for the Scheduling options and preview. */
    schedulingData?: { services: (BookableService & { availability?: string | null })[]; availabilities: PreviewAvailability[] }
}

export interface PaymentConfig {
    card: { display_preference: { preference: Stripe.PaymentMethodConfiguration.Card.DisplayPreference.Preference } },
    google_pay: { display_preference: { preference: Stripe.PaymentMethodConfiguration.GooglePay.DisplayPreference.Preference } },
    apple_pay: { display_preference: { preference: Stripe.PaymentMethodConfiguration.ApplePay.DisplayPreference.Preference } },
    amazon_pay: { display_preference: { preference: Stripe.PaymentMethodConfiguration.AmazonPay.DisplayPreference.Preference } },
    cashapp: { display_preference: { preference: Stripe.PaymentMethodConfiguration.Cashapp.DisplayPreference.Preference } }
}

export type BookingSettingsSection = 'payments' | 'scheduling' | 'policies'

const SECTION_TITLES: Record<BookingSettingsSection, { title: string; caption: string }> = {
    payments: { title: 'Payments & deposits', caption: 'Deposits, fees and how clients pay' },
    scheduling: { title: 'Scheduling', caption: 'Start times, limits, rest and when clients can book' },
    policies: { title: 'Policies & agreements', caption: 'Refunds, cancellations, reschedules and what clients agree to' },
}

export default function BookingSettingsClient({ businessUser, policyData, paymentConfig, schedulingData, section }: PageProps & { section?: BookingSettingsSection }) {
    // One page per sidebar item; no section = everything (tours use this).
    const show = (s: BookingSettingsSection) => !section || section === s
    const [bookingPolicy, setBookingPolicy] = useState<BookingSettings>({
        deposit: policyData.deposit,
        lateFee: parseLateFee(policyData.late_fee),
        noShowPolicy: policyData.no_show,
        ...('no_show_fee' in policyData ? { noShowFee: parseNoShowFee(policyData.no_show_fee) } : {}),
        rescheduleLimit: policyData.reschedule_limit!.toString(),
        rescheduleDayLimit: policyData.reschedule_day_limit!.toString(),
        cancelDayLimit: policyData.cancel_day_limit!.toString(),
        importantInfo: policyData.important_info!,
        readBeforeBooking: policyData.read_before_booking!,
        refundPolicy: parseRefundPolicy(policyData.refund_policy),
        agreements: parseAgreementSettings(policyData.agreements),
        scheduling: parseScheduling(policyData.scheduling),
        bookAheadValue: policyData.book_ahead_value,
        endOfAppointmentPay: endPayEnabled((businessUser as any).account_settings),
        bookingWindow: parseBookingWindow((policyData as any).booking_window),
        ...('processing_fee' in policyData ? { processingFee: parseProcessingFee(policyData.processing_fee) } : {}),
        ...('manual_approval' in policyData ? { manualApproval: policyData.manual_approval === true } : {}),
    })

    enum PaymentValue {
        GooglePay = "GOOGLE_PAY",
        ApplePay = "APPLE_PAY",
        AmazonPay = "AMAZON_PAY",
        CashApp = "CASH_APP"
    }

    const [paymentMethodConfig, setPaymentMethodConfig] = useState<PaymentConfig | null>(
        paymentConfig !== undefined ? {
            card: { display_preference: { preference: paymentConfig.card?.display_preference.preference! } },
            google_pay: { display_preference: { preference: paymentConfig.google_pay?.display_preference.preference! } },
            apple_pay: { display_preference: { preference: paymentConfig.apple_pay?.display_preference.preference! } },
            amazon_pay: { display_preference: { preference: paymentConfig.amazon_pay?.display_preference.preference! } },
            cashapp: { display_preference: { preference: paymentConfig.cashapp?.display_preference.preference! } }
        } : null
    )

    const [savedPaymentMethods, setSavedPaymentMethods] = useState(paymentMethodConfig)
    const [isLoading, setIsLoading] = useState(false)
    const [saveMessage, setSaveMessage] = useState<{ ok: boolean; text: string } | null>(null)
    const growth = effectivePlanType(businessUser.plan_type) === 'GROWTH'
    const [savedRefundPolicy, setSavedRefundPolicy] = useState(() => parseRefundPolicy(policyData.refund_policy))
    const refundProblem = refundPolicySaveProblem(bookingPolicy.refundPolicy, savedRefundPolicy, growth)
    const [savedScheduling, setSavedScheduling] = useState<Scheduling | null>(() => (policyData.scheduling ? parseScheduling(policyData.scheduling) : null))
    const schedulingIssue = schedulingProblem(bookingPolicy.scheduling, savedScheduling, growth)
    const waiverProblem = bookingPolicy.agreements.waiver.enabled && !bookingPolicy.agreements.waiver.text.trim()
    // A $100 service, to show clients' view of the policy with a deposit.
    const sampleDepositCents = bookingPolicy.deposit.enabled ? calculateDeposit(bookingPolicy.deposit as any, 10000) : null
    const [open, setOpen] = useState(false)
    const [upgradeLoading, setUpgradeLoading] = useState(false)
    const [unitOfTime, setUnitOfTime] = useState<string>(bookAheadParts(policyData.book_ahead_value).unit)
    const [bookingAdvanceValue, setBookingAdvanceValue] = useState(bookAheadParts(policyData.book_ahead_value).value)
    const [bookingAdvanceError, setBookingAdvanceError] = useState(false)

    const router = useRouter()
    const { openUpgrade } = useUpgrade()

    const handleUpgrade = () => openUpgrade()

    const handlePaymentMethodConfig = (value: PaymentValue, checked: boolean) => {
        if (value === PaymentValue.GooglePay) {
            setPaymentMethodConfig({ ...paymentMethodConfig!, google_pay: { display_preference: { preference: checked ? 'on' : 'off' } } })
        } else if (value === PaymentValue.ApplePay) {
            setPaymentMethodConfig({ ...paymentMethodConfig!, apple_pay: { display_preference: { preference: checked ? 'on' : 'off' } } })
        } else if (value === PaymentValue.AmazonPay) {
            setPaymentMethodConfig({ ...paymentMethodConfig!, amazon_pay: { display_preference: { preference: checked ? 'on' : 'off' } } })
        } else if (value === PaymentValue.CashApp) {
            setPaymentMethodConfig({ ...paymentMethodConfig!, cashapp: { display_preference: { preference: checked ? 'on' : 'off' } } })
        }
    }

    const interceptPaymentToggle = (value: PaymentValue, checked: boolean) => {
        if (effectivePlanType(businessUser.plan_type) === 'STARTER') {
            setOpen(true)
            return
        }
        handlePaymentMethodConfig(value, checked)
    }

    const isOnboarded = businessUser.completed_stripe_onboarding

    return (
        <div className="aa-page space-y-6">
            <BookingSettingsTour />

            {/* Upgrade Dialog */}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle style={{ fontFamily: SERIF, fontSize: '1.35rem', color: BRAND.dark }}>
                            You've reached your monthly limit
                        </DialogTitle>
                        <p className="text-sm mt-1" style={{ color: BRAND.warm }}>
                            That's amazing growth. Upgrade to keep the momentum going.
                        </p>
                    </DialogHeader>
                    <div className="space-y-2 py-1">
                        {['Unlimited bookings', 'Apple Pay, Google Pay, Cash App Pay', 'Automated reminders', 'Detailed analytics', 'Drag & drop builder'].map(f => (
                            <div key={f} className="flex items-center gap-2 text-sm" style={{ color: BRAND.dark }}>
                                <Check size={13} style={{ color: BRAND.gold }} />{f}
                            </div>
                        ))}
                    </div>
                    <div>
                        <p className="text-sm font-semibold" style={{ color: BRAND.dark }}>{dollars(GROWTH_MONTHLY_CENTS)}/month · {TRIAL_DAYS}-day free trial</p>
                        <p className="text-xs mt-0.5" style={{ color: BRAND.warm }}>No credit card required</p>
                    </div>
                    <DialogFooter className="flex-col gap-2 sm:flex-col">
                        <ShadcnButton onClick={handleUpgrade} disabled={upgradeLoading} className="w-full" style={{ backgroundColor: BRAND.red, color: 'white', border: 'none' }}>
                            {upgradeLoading ? 'Loading…' : 'Start Free Trial'}
                        </ShadcnButton>
                        <ShadcnButton variant="ghost" onClick={() => setOpen(false)} className="w-full" style={{ color: BRAND.warm }}>
                            Maybe Later
                        </ShadcnButton>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Page header */}
            <div>
                <h1 className="text-2xl font-semibold" style={{ fontFamily: SERIF, color: BRAND.dark }}>{section ? SECTION_TITLES[section].title : 'Booking Settings'}</h1>
                <p className="text-sm mt-1" style={{ color: BRAND.warm }}>{section ? SECTION_TITLES[section].caption : 'Customize how clients book with you'}</p>
            </div>

            {show('payments') && (
            <div className="aa-split">
            <div className="aa-stack">
            {/* Deposits */}
            <div data-tour="settings-deposit">
            <Section label="Deposits">
                {!isOnboarded && (
                    <a href={`/onboarding/${businessUser.stripe_acc_id}`} className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg mb-3" style={{ backgroundColor: 'rgba(201,151,74,0.08)', color: BRAND.gold }}>
                        <Info size={13} />
                        Complete Monetization Onboarding to enable deposits
                    </a>
                )}
                <SettingRow
                    label="Require a deposit during booking"
                    description="Clients will be charged a deposit when they book"
                >
                    <Checkbox
                        checked={bookingPolicy.deposit.enabled}
                        disabled={!isOnboarded}
                        onCheckedChange={(checked: boolean) => setBookingPolicy({
                            ...bookingPolicy,
                            deposit: { ...bookingPolicy.deposit, enabled: checked },
                            // The two don't go together: a paid deposit books the time.
                            ...(checked && bookingPolicy.manualApproval ? { manualApproval: false } : {}),
                        })}
                    />
                </SettingRow>

                {bookingPolicy.deposit.enabled && (
                    <div className="mt-4 pl-4 border-l-2 space-y-4" style={{ borderColor: BRAND.sand }}>
                        <p className="text-xs font-medium" style={{ color: BRAND.warm }}>Deposit type</p>
                        <div className="flex gap-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    checked={bookingPolicy.deposit.settings?.type === Type.PERCENT}
                                    onChange={() => setBookingPolicy({ ...bookingPolicy, deposit: { ...bookingPolicy.deposit, settings: { ...bookingPolicy.deposit.settings, type: Type.PERCENT } } })}
                                    className="accent-current"
                                    style={{ accentColor: BRAND.gold }}
                                />
                                <span className="text-sm" style={{ color: BRAND.dark }}>Percent rate</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    checked={bookingPolicy.deposit.settings?.type === Type.FLAT}
                                    onChange={() => setBookingPolicy({ ...bookingPolicy, deposit: { ...bookingPolicy.deposit, settings: { ...bookingPolicy.deposit.settings, type: Type.FLAT } } })}
                                    style={{ accentColor: BRAND.gold }}
                                />
                                <span className="text-sm" style={{ color: BRAND.dark }}>Flat rate</span>
                            </label>
                        </div>
                        {bookingPolicy.deposit.settings?.type === Type.PERCENT && (
                            <div className="flex items-center gap-2">
                                <BrandInput
                                    type="number"
                                    value={bookingPolicy.deposit.settings?.value}
                                    onChange={(e) => setBookingPolicy({ ...bookingPolicy, deposit: { enabled: true, settings: { value: parseInt(e.target.value), type: Type.PERCENT, subtraction: bookingPolicy.deposit.settings.subtraction } } })}
                                    className="w-24"
                                />
                                <span className="text-sm" style={{ color: BRAND.warm }}>%</span>
                            </div>
                        )}
                        {bookingPolicy.deposit.settings?.type === Type.FLAT && (
                            <div className="flex items-center gap-2">
                                <span className="text-sm" style={{ color: BRAND.warm }}>$</span>
                                {/* Flat deposits are stored in dollars. This field used to be unconnected. */}
                                <BrandInput
                                    type="number"
                                    min={1}
                                    step="0.01"
                                    inputMode="decimal"
                                    value={Number.isFinite(bookingPolicy.deposit.settings?.value) ? bookingPolicy.deposit.settings.value : ''}
                                    onChange={(e) => setBookingPolicy({ ...bookingPolicy, deposit: { enabled: true, settings: { value: parseFloat(e.target.value), type: Type.FLAT, subtraction: bookingPolicy.deposit.settings.subtraction } } })}
                                    className="w-24"
                                />
                            </div>
                        )}
                    </div>
                )}
            </Section>
            </div>

            {/* What's left to pay after the deposit */}
            <Section label="End of Appointment Pay">
                {!isOnboarded && (
                    <a href={`/onboarding/${businessUser.stripe_acc_id}`} className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg mb-3" style={{ backgroundColor: 'rgba(201,151,74,0.08)', color: BRAND.gold }}>
                        <Info size={13} />
                        Complete Monetization Onboarding to take payments online
                    </a>
                )}
                <SettingRow
                    label="Let clients pay online at the end of their appointment"
                    description={isOnboarded && !bookingPolicy.endOfAppointmentPay
                        ? 'Clients pay you in person. No payment links are sent, the QR code is hidden, and links you already sent stop working.'
                        : 'We send clients a payment link 15 minutes before their appointment ends. You can also send one yourself or show a QR code.'}
                >
                    <Checkbox
                        aria-label="Let clients pay online at the end of their appointment"
                        checked={isOnboarded && bookingPolicy.endOfAppointmentPay}
                        disabled={!isOnboarded}
                        onCheckedChange={(checked: boolean) => setBookingPolicy({ ...bookingPolicy, endOfAppointmentPay: checked })}
                    />
                </SettingRow>
            </Section>

            {/* Accept or decline each booking: only without a deposit */}
            {bookingPolicy.manualApproval !== undefined && (
            <Section label="Booking Requests">
                <SettingRow
                    label="Approve each online booking myself"
                    description={bookingPolicy.deposit.enabled
                        ? 'Only available without a deposit. Turn deposits off to approve bookings yourself.'
                        : 'Clients send a request instead of booking right away. The time is held while you accept or decline. Requests you don’t answer within 24 hours expire.'}
                >
                    <Checkbox
                        aria-label="Approve each online booking myself"
                        checked={bookingPolicy.manualApproval}
                        disabled={bookingPolicy.deposit.enabled}
                        onCheckedChange={(checked: boolean) => setBookingPolicy({ ...bookingPolicy, manualApproval: checked })}
                    />
                </SettingRow>
                {bookingPolicy.manualApproval && (
                    <p className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg mt-3" style={{ backgroundColor: 'rgba(201,151,74,0.08)', color: BRAND.dark }}>
                        <Info size={13} className="shrink-0 mt-0.5" style={{ color: BRAND.gold }} />
                        We email you about every request, even if booking alerts are off. Requests also show at the top of your dashboard.
                    </p>
                )}
            </Section>
            )}

            {/* No-show fee: the card is saved with the deposit, or on its own on Growth */}
            {bookingPolicy.noShowFee && (
            <Section label="No-Show Fee">
                <SettingRow
                    label="Charge a fee when a client doesn't show up"
                    description={bookingPolicy.deposit.enabled
                        ? "The card a client pays their deposit with is saved. If they no-show, you can charge this fee from the appointment — it's never charged automatically."
                        : "Clients save a card when they book (nothing is charged). If they no-show, you can charge this fee from the appointment — it's never charged automatically."}
                >
                    <Checkbox
                        checked={bookingPolicy.noShowFee.enabled}
                        disabled={!isOnboarded || (!bookingPolicy.deposit.enabled && !growth && !bookingPolicy.noShowFee.enabled)}
                        onCheckedChange={(checked: boolean) => setBookingPolicy({
                            ...bookingPolicy,
                            noShowFee: { ...bookingPolicy.noShowFee!, enabled: checked, value: bookingPolicy.noShowFee!.value || (bookingPolicy.noShowFee!.type === 'percent' ? 50 : 25) },
                        })}
                    />
                </SettingRow>
                {!bookingPolicy.deposit.enabled && !growth && !bookingPolicy.noShowFee.enabled && (
                    <p className="text-xs mt-2 flex flex-wrap items-center gap-1" style={{ color: BRAND.warm }}>
                        Turn on deposits to use a no-show fee, or
                        <button type="button" onClick={handleUpgrade} className="underline" style={{ color: BRAND.gold }}>save cards without a deposit on Growth</button>
                    </p>
                )}
                {bookingPolicy.noShowFee.enabled && (
                    <div className="mt-4 pl-4 border-l-2 space-y-3" style={{ borderColor: BRAND.sand }}>
                        <div className="flex gap-4">
                            {(['flat', 'percent'] as const).map(t => (
                                <label key={t} className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        checked={bookingPolicy.noShowFee!.type === t}
                                        onChange={() => setBookingPolicy({ ...bookingPolicy, noShowFee: { ...bookingPolicy.noShowFee!, type: t, value: t === 'percent' ? 50 : 25 } })}
                                        style={{ accentColor: BRAND.gold }}
                                    />
                                    <span className="text-sm" style={{ color: BRAND.dark }}>{t === 'flat' ? 'Flat amount' : 'Percent of the service price'}</span>
                                </label>
                            ))}
                        </div>
                        <div className="flex items-center gap-2">
                            {bookingPolicy.noShowFee.type === 'flat' && <span className="text-sm" style={{ color: BRAND.warm }}>$</span>}
                            <BrandInput
                                type="number"
                                min={1}
                                max={bookingPolicy.noShowFee.type === 'percent' ? 100 : undefined}
                                step={bookingPolicy.noShowFee.type === 'percent' ? '1' : '0.01'}
                                value={Number.isFinite(bookingPolicy.noShowFee.value) && bookingPolicy.noShowFee.value > 0 ? bookingPolicy.noShowFee.value : ''}
                                onChange={(e) => setBookingPolicy({ ...bookingPolicy, noShowFee: { ...bookingPolicy.noShowFee!, value: parseFloat(e.target.value) } })}
                                className="w-24"
                            />
                            {bookingPolicy.noShowFee.type === 'percent' && <span className="text-sm" style={{ color: BRAND.warm }}>%</span>}
                        </div>
                        <p className="text-xs" style={{ color: BRAND.warm }}>
                            On top of the deposit you keep. Clients see the fee before they pay, and it applies to bookings made after you turn it on.
                        </p>
                    </div>
                )}
            </Section>
            )}

            {/* Late fee — added by the business from the appointment, paid with the balance */}
            <Section label="Late Fee">
                <SettingRow
                    label="Charge a late fee"
                    description="You decide who was late: add the fee from the appointment and it's included in what the client pays at the end — by payment link, QR code or cash."
                >
                    <Checkbox
                        checked={bookingPolicy.lateFee.enabled}
                        onCheckedChange={(checked: boolean) => setBookingPolicy({
                            ...bookingPolicy,
                            lateFee: { ...bookingPolicy.lateFee, enabled: checked, value: bookingPolicy.lateFee.value || (bookingPolicy.lateFee.type === 'percent' ? 10 : 15) },
                        })}
                    />
                </SettingRow>
                {bookingPolicy.lateFee.enabled && (
                    <div className="mt-4 pl-4 border-l-2 space-y-3" style={{ borderColor: BRAND.sand }}>
                        <div className="flex gap-4">
                            {(['flat', 'percent'] as const).map(t => (
                                <label key={t} className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        checked={bookingPolicy.lateFee.type === t}
                                        onChange={() => setBookingPolicy({ ...bookingPolicy, lateFee: { ...bookingPolicy.lateFee, type: t, value: t === 'percent' ? 10 : 15 } })}
                                        style={{ accentColor: BRAND.gold }}
                                    />
                                    <span className="text-sm" style={{ color: BRAND.dark }}>{t === 'flat' ? 'Flat amount' : 'Percent of the service price'}</span>
                                </label>
                            ))}
                        </div>
                        <div className="flex items-center gap-2">
                            {bookingPolicy.lateFee.type === 'flat' && <span className="text-sm" style={{ color: BRAND.warm }}>$</span>}
                            <BrandInput
                                type="number"
                                min={1}
                                max={bookingPolicy.lateFee.type === 'percent' ? 100 : undefined}
                                step={bookingPolicy.lateFee.type === 'percent' ? '1' : '0.01'}
                                value={Number.isFinite(bookingPolicy.lateFee.value) && bookingPolicy.lateFee.value > 0 ? bookingPolicy.lateFee.value : ''}
                                onChange={(e) => setBookingPolicy({ ...bookingPolicy, lateFee: { ...bookingPolicy.lateFee, value: parseFloat(e.target.value) } })}
                                className="w-24"
                            />
                            {bookingPolicy.lateFee.type === 'percent' && <span className="text-sm" style={{ color: BRAND.warm }}>%</span>}
                        </div>
                        <InlineNumberRule
                            prefix="Tell clients it applies after"
                            suffix="minutes late"
                            value={String(bookingPolicy.lateFee.graceMinutes)}
                            onChange={(v) => setBookingPolicy({ ...bookingPolicy, lateFee: { ...bookingPolicy.lateFee, graceMinutes: Math.max(0, parseInt(v) || 0) } })}
                        />
                        {describeLateFee(parseLateFee(bookingPolicy.lateFee)) && (
                            <p className="text-xs" style={{ color: BRAND.warm }}>
                                Clients see: &ldquo;{describeLateFee(parseLateFee(bookingPolicy.lateFee))}&rdquo;
                            </p>
                        )}
                    </div>
                )}
            </Section>

            </div>
            <div className="aa-stack">
            {/* Processing fee — a booking fee on every booking, capped at real card fees */}
            {bookingPolicy.processingFee && (() => {
                const fee = bookingPolicy.processingFee
                const tier = feeTierFor(businessUser as any)
                const allIn = showsAllInPrices((businessUser as any)?.account_settings?.business_address?.state)
                const setFee = (patch: Partial<ProcessingFee>) => setBookingPolicy({ ...bookingPolicy, processingFee: { ...fee, ...patch } })
                const sample = processingFeeCents(fee, 10000, tier)
                return (
                    <Section label="Processing Fee">
                        <SettingRow
                            label="Add a processing fee to bookings"
                            description="Off by default. It's added to every booking however the client pays (card, cash or anything else), never more than your card fees, and clients see it as its own line before they book."
                        >
                            <Checkbox
                                aria-label="Add a processing fee"
                                checked={fee.mode !== 'off'}
                                onCheckedChange={(checked: boolean) => setFee({ mode: checked ? 'cover' : 'off' })}
                            />
                        </SettingRow>
                        {fee.mode !== 'off' && (
                            <div className="mt-4 pl-4 border-l-2 space-y-3" style={{ borderColor: BRAND.sand }} data-testid="processing-fee">
                                <div className="flex flex-col gap-2">
                                    {([
                                        ['cover', tier === 'PRO' ? 'Cover my card fees exactly (2.9% + 30¢)' : 'Cover my card fees exactly (3.9% + 30¢)'],
                                        ['percent', 'A percent of the booking'],
                                        ['flat', 'A flat amount per booking'],
                                    ] as const).map(([mode, label]) => (
                                        <label key={mode} className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" name="processing-fee-mode" checked={fee.mode === mode} onChange={() => setFee({ mode })} style={{ accentColor: BRAND.gold }} />
                                            <span className="text-sm" style={{ color: BRAND.dark }}>{label}</span>
                                        </label>
                                    ))}
                                </div>
                                {fee.mode === 'percent' && (
                                    <div className="flex items-center gap-2">
                                        <BrandInput type="number" min={0.1} max={10} step="0.1" aria-label="Processing fee percent" className="w-24"
                                            value={fee.percent} onChange={(e) => setFee({ percent: parseFloat(e.target.value) || 0 })} />
                                        <span className="text-sm" style={{ color: BRAND.warm }}>%</span>
                                    </div>
                                )}
                                {fee.mode === 'flat' && (
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm" style={{ color: BRAND.warm }}>$</span>
                                        <BrandInput type="number" min={0.01} step="0.01" aria-label="Processing fee amount" className="w-24"
                                            value={fee.flatCents / 100} onChange={(e) => setFee({ flatCents: Math.round((parseFloat(e.target.value) || 0) * 100) })} />
                                    </div>
                                )}
                                <p className="text-xs" style={{ color: BRAND.warm }}>
                                    On a $100 booking clients see &ldquo;Processing fee ${(sample / 100).toFixed(2)}&rdquo;{fee.mode !== 'cover' && sample < (fee.mode === 'flat' ? fee.flatCents : Math.round(100 * fee.percent)) ? ' (lowered to your card fees)' : ''}.
                                    {allIn ? ' Your business is in California, so the prices clients see already include it.' : ''}
                                </p>
                            </div>
                        )}
                    </Section>
                )
            })()}

            {/* Payment Methods */}
            <Section label="Payment Methods">
                {!isOnboarded && (
                    <a href={`/onboarding/${businessUser.stripe_acc_id}`} className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg mb-3" style={{ backgroundColor: 'rgba(201,151,74,0.08)', color: BRAND.gold }}>
                        <Info size={13} />
                        Complete Monetization Onboarding to enable payment methods
                    </a>
                )}
                <div className="space-y-2">
                    <PaymentMethodRow
                        logo="https://img.icons8.com/color/48/mastercard-logo.png"
                        name="Debit / Credit Card"
                        checked={true}
                        disabled={true}
                        onChange={() => {}}
                        locked={false}
                    />
                    <PaymentMethodRow
                        logo="https://img.icons8.com/external-tal-revivo-color-tal-revivo/96/external-google-pay-is-the-fast-simple-way-to-pay-online-in-stores-and-more-logo-color-tal-revivo.png"
                        name="Google Pay"
                        checked={paymentMethodConfig?.google_pay.display_preference.preference === 'on'}
                        disabled={!isOnboarded}
                        onChange={(checked) => interceptPaymentToggle(PaymentValue.GooglePay, checked)}
                        locked={effectivePlanType(businessUser.plan_type) === 'STARTER'}
                    />
                    <PaymentMethodRow
                        logo="https://img.icons8.com/ios-glyphs/90/apple-pay.png"
                        name="Apple Pay"
                        checked={paymentMethodConfig?.apple_pay.display_preference.preference === 'on'}
                        disabled={!isOnboarded}
                        onChange={(checked) => interceptPaymentToggle(PaymentValue.ApplePay, checked)}
                        locked={effectivePlanType(businessUser.plan_type) === 'STARTER'}
                    />
                    <PaymentMethodRow
                        logo="https://img.icons8.com/windows/32/amazon-pay.png"
                        name="Amazon Pay"
                        checked={paymentMethodConfig?.amazon_pay.display_preference.preference === 'on'}
                        disabled={!isOnboarded}
                        onChange={(checked) => interceptPaymentToggle(PaymentValue.AmazonPay, checked)}
                        locked={effectivePlanType(businessUser.plan_type) === 'STARTER'}
                    />
                    <PaymentMethodRow
                        logo="https://img.icons8.com/fluency/48/cash-app--v1.png"
                        name="Cash App Pay"
                        checked={paymentMethodConfig?.cashapp.display_preference.preference === 'on'}
                        disabled={!isOnboarded}
                        onChange={(checked) => interceptPaymentToggle(PaymentValue.CashApp, checked)}
                        locked={effectivePlanType(businessUser.plan_type) === 'STARTER'}
                    />
                </div>
            </Section>

            </div>
            </div>
            )}
            {show('scheduling') && (
            <div className="aa-stack">
            <div data-tour="settings-booking-window">
            <Section label="When Clients Can Book">
                    <div>
                        <FieldCaption>Keep a rolling window, or open your calendar a month at a time</FieldCaption>
                        <div className="mt-2">
                            <BookingWindowSettings
                                value={bookingPolicy.bookingWindow ?? { mode: 'rolling' }}
                                onChange={bookingWindow => setBookingPolicy({ ...bookingPolicy, bookingWindow })}
                                bookAhead={`${bookingAdvanceValue} ${unitOfTime}`}
                                timezone={(businessUser as any)?.account_settings?.timezone || 'America/New_York'}
                                rollingField={
                                    <div className="flex flex-col gap-1.5">
                                        <div className="grid max-w-[280px] grid-cols-2 gap-2">
                                            <input
                                                type="number"
                                                aria-label="How far ahead clients can book"
                                                aria-invalid={bookingAdvanceError}
                                                min={unitOfTime === 'month' ? 1 : unitOfTime === 'week' ? 4 : 28}
                                                value={bookingAdvanceValue}
                                                onChange={(e) => {
                                                    const v = Number(e.target.value)
                                                    const min = unitOfTime === 'month' ? 1 : unitOfTime === 'week' ? 4 : 28
                                                    setBookingAdvanceError(v < min)
                                                    setBookingAdvanceValue(v)
                                                }}
                                            />
                                            <select
                                                aria-label="Days, weeks or months"
                                                value={unitOfTime}
                                                onChange={(e) => {
                                                    const unit = e.target.value
                                                    setUnitOfTime(unit)
                                                    setBookingAdvanceValue(unit === 'month' ? 1 : unit === 'day' ? 28 : 4)
                                                    setBookingAdvanceError(false)
                                                }}
                                            >
                                                <option value="month">month(s)</option>
                                                <option value="week">weeks</option>
                                                <option value="day">days</option>
                                            </select>
                                        </div>
                                        {bookingAdvanceError && (
                                            <p role="alert" className="flex items-center gap-1 text-xs" style={{ color: '#C83737' }}>
                                                <Info size={13} /> Must allow at least 1 month, 4 weeks, or 28 days
                                            </p>
                                        )}
                                    </div>
                                }
                            />
                        </div>
                    </div>
            </Section>
            </div>
            {/* Scheduling: start times, day rules, limits, rest */}
            <div data-tour="settings-scheduling">
            <Section label="Scheduling">
                <p className="text-xs mb-4" style={{ color: BRAND.warm }}>
                    Decide how start times are offered so your days fill up the way you want. Uses each booking’s real time, including size, length and add-ons.
                </p>
                <SchedulingSettings
                    value={bookingPolicy.scheduling}
                    onChange={scheduling => setBookingPolicy({ ...bookingPolicy, scheduling })}
                    growth={growth}
                    saved={savedScheduling}
                    services={schedulingData?.services ?? []}
                    availabilities={schedulingData?.availabilities ?? []}
                    timezone={(businessUser as any)?.account_settings?.timezone || 'America/New_York'}
                    onUpgrade={handleUpgrade}
                />
            </Section>
            </div>

            </div>
            )}
            {show('policies') && (
            <div className="aa-split">
            {/* Refunds & cancellations */}
            <div data-tour="settings-refunds">
            <Section label="Refunds & Cancellations">
                <p className="text-xs mb-4" style={{ color: BRAND.warm }}>
                    Choose what clients get back when they cancel. Refunds happen automatically when a client cancels from their link, and clients see this policy on your booking page and website before they book.
                </p>
                <RefundPolicySettings
                    value={bookingPolicy.refundPolicy}
                    onChange={refundPolicy => setBookingPolicy({ ...bookingPolicy, refundPolicy })}
                    growth={growth}
                    saved={savedRefundPolicy}
                    depositCents={sampleDepositCents}
                    onUpgrade={handleUpgrade}
                />
            </Section>
            </div>

            <div className="aa-stack">
            {/* Client agreements */}
            <Section label="Client Agreements">
                <AgreementSettingsEditor
                    value={bookingPolicy.agreements}
                    onChange={agreements => setBookingPolicy({ ...bookingPolicy, agreements })}
                />
            </Section>

            {/* Appointments (without a refund policy: the old limits) */}
            {!bookingPolicy.refundPolicy && (
            <div data-tour="settings-reschedule">
            <Section label="Appointments">
                <div className="space-y-4">
                    <InlineNumberRule
                        prefix="Clients can reschedule"
                        suffix="times before having to repay their deposit"
                        value={bookingPolicy.rescheduleLimit}
                        onChange={(v) => setBookingPolicy({ ...bookingPolicy, rescheduleLimit: v })}
                    />
                    <InlineNumberRule
                        prefix="Clients can't reschedule within"
                        suffix="days of their appointment"
                        value={bookingPolicy.rescheduleDayLimit}
                        onChange={(v) => setBookingPolicy({ ...bookingPolicy, rescheduleDayLimit: v })}
                    />
                    <div data-tour="settings-cancellation">
                    <InlineNumberRule
                        prefix="Clients can't cancel within"
                        suffix="days of their appointment"
                        value={bookingPolicy.cancelDayLimit}
                        onChange={(v) => setBookingPolicy({ ...bookingPolicy, cancelDayLimit: v })}
                    />
                    </div>
                </div>
            </Section>
            </div>
            )}

            <div>
            <Section label="Read Before Booking">
                    <div>
                        <FieldCaption>Shown to clients before they start booking — policies, prep instructions, etc.</FieldCaption>
                        <BrandTextarea
                            value={bookingPolicy.readBeforeBooking}
                            onChange={(e) => setBookingPolicy({ ...bookingPolicy, readBeforeBooking: e.target.value })}
                        />
                    </div>
            </Section>
            </div>
            </div>
            </div>
            )}

            {/* Save */}
            <div className="aa-savebar">
            <button
                disabled={isLoading || !!refundProblem || !!schedulingIssue || waiverProblem || (bookingAdvanceError && (bookingPolicy.bookingWindow?.mode ?? 'rolling') === 'rolling') || !!(bookingPolicy.bookingWindow && bookingWindowProblem(bookingPolicy.bookingWindow, DateTime.now().setZone((businessUser as any)?.account_settings?.timezone || 'America/New_York').toISODate()!))}
                onClick={async () => {
                    setIsLoading(true)
                    setSaveMessage(null)
                    const clone = { ...bookingPolicy, bookAheadValue: `${bookingAdvanceValue} ${unitOfTime}` }
                    try {
                        const res: any = await handleBookingSettings(clone, businessUser.business_id, paymentMethodConfig, savedPaymentMethods)
                        if (res && !Array.isArray(res) && (res.error || res.message)) setSaveMessage({ ok: false, text: res.error ?? res.message })
                        else if (res === false) setSaveMessage({ ok: false, text: 'Finish payments setup before turning on deposits.' })
                        else {
                            setSavedRefundPolicy(bookingPolicy.refundPolicy)
                            setSavedScheduling(bookingPolicy.scheduling)
                            if (res?.warning) setSaveMessage({ ok: false, text: res.warning })
                            else {
                                setSavedPaymentMethods(paymentMethodConfig)
                                setSaveMessage({ ok: true, text: 'Saved.' })
                            }
                        }
                    } catch {
                        setSaveMessage({ ok: false, text: 'Something went wrong. Please try again.' })
                    }
                    setIsLoading(false)
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-50"
                style={{ backgroundColor: BRAND.dark, color: 'white' }}
            >
                {isLoading && <CssVarsProvider><CircularProgress size="sm" sx={{ '--CircularProgress-trackColor': 'rgba(255,255,255,0.3)', '--CircularProgress-progressColor': 'white' }} /></CssVarsProvider>}
                {isLoading ? 'Saving…' : 'Save Changes'}
            </button>
            {saveMessage && (
                <p role="status" className="text-sm" style={{ color: saveMessage.ok ? '#16a34a' : '#C83737' }}>{saveMessage.text}</p>
            )}
            </div>
        </div>
    )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="rounded-2xl p-5 border" style={{ borderColor: BRAND.sand, backgroundColor: 'white' }}>
            <p className="text-xs font-semibold tracking-widest mb-4" style={{ color: BRAND.gold }}>{label.toUpperCase()}</p>
            {children}
        </div>
    )
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
    return (
        <label className="flex cursor-pointer items-start justify-between gap-4">
            <span>
                <span className="block text-sm font-medium" style={{ color: BRAND.dark }}>{label}</span>
                {description && <span className="block text-xs mt-0.5" style={{ color: BRAND.warm }}>{description}</span>}
            </span>
            {children}
        </label>
    )
}

function PaymentMethodRow({ logo, name, checked, disabled, onChange, locked }: {
    logo: string; name: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void; locked: boolean
}) {
    return (
        <div
            className="flex items-center justify-between px-4 py-3 rounded-xl border"
            style={{ borderColor: BRAND.sand, backgroundColor: checked ? 'rgba(201,151,74,0.04)' : 'white' }}
        >
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ backgroundColor: BRAND.cream }}>
                    <img width={22} height={22} src={logo} alt={name} />
                </div>
                <span className="text-sm font-medium" style={{ color: BRAND.dark }}>{name}</span>
                {locked && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(201,151,74,0.1)', color: BRAND.gold }}>
                        <Lock size={10} />Growth
                    </span>
                )}
            </div>
            <Checkbox
                checked={checked}
                disabled={disabled}
                onCheckedChange={onChange}
            />
        </div>
    )
}

function InlineNumberRule({ prefix, suffix, value, onChange }: { prefix: string; suffix: string; value: string; onChange: (v: string) => void }) {
    return (
        <label className="aa-field">
            {prefix}
            <span className="flex items-center gap-2.5 font-normal">
                <input type="number" value={value} onChange={(e) => onChange(e.target.value)} className="shrink-0 text-center" style={{ width: 72 }} />
                <span className="text-sm" style={{ color: BRAND.warm }}>{suffix}</span>
            </span>
        </label>
    )
}

function BrandInput({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            {...props}
            className={className}
        />
    )
}

function BrandTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return (
        <textarea
            {...props}
            rows={4}
            className="mt-2 w-full resize-none"
        />
    )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
    return <p className="text-sm font-medium" style={{ color: BRAND.dark }}>{children}</p>
}

function FieldCaption({ children }: { children: React.ReactNode }) {
    return <p className="text-xs mt-0.5" style={{ color: BRAND.warm }}>{children}</p>
}
