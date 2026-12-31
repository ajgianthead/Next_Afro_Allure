'use client'

import { INDUSTRIES, parseIndustries } from '@/features/services/industries'
import { effectivePlanType } from '@/lib/beta'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog'
import { useUpgrade } from '@/features/billing/components/UpgradeDialog'
import { SmsAddonSection } from '@/features/billing/components/SmsAddonSection'
import { switchGrowthInterval } from 'app/for-businesses/actions'
import {
    dollars, GROWTH_MONTHLY_CENTS, GROWTH_YEARLY_CENTS, STARTER_LIMITS, YEARLY_FREE_MONTHS,
    YEARLY_FULL_PRICE_CENTS, YEARLY_SAVINGS_CENTS, YEARLY_SAVINGS_PERCENT,
} from '@/features/billing/plans'
import { validateBusinessAddress, normalizeBusinessAddress } from '@/lib/businessAddress'
import { FREE_FEE_COPY, STRIPE_PROCESSING_LABEL } from '@/lib/fees'
import { isLifetime } from '@/features/billing/lifetime'
import { saveAccountSettings, cancelSubscription, reactivateSubscription, createBillingPortalSession } from './actions'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'

export interface AccountSettings {
    business_address: {
        no_address: boolean
        line_1: string
        line_2: string
        city: string
        state: string
        zip_code: string
    }
    notifications: {
        email: boolean
        email_24: boolean
        email_1: boolean
    }
    app_reminders: {
        email_24: boolean
        email_1: boolean
    }
    /** IANA timezone used to show the right times in emails and reminders. */
    timezone?: string
    /** What the business does (hair, nails, lashes…): service templates and wording follow it. */
    industries?: string[]
}

export interface SubscriptionInfo {
    id: string
    status: string
    current_period_end: number
    cancel_at_period_end: boolean
    trial_end: number | null
    interval: 'month' | 'year'
}

const DEFAULT_SETTINGS: AccountSettings = {
    business_address: { no_address: false, line_1: '', line_2: '', city: '', state: '', zip_code: '' },
    notifications: { email: true, email_24: false, email_1: false },
    app_reminders: { email_24: false, email_1: false },
}

// Older accounts can be missing whole sections; fill them so the form never
// reads undefined and the save writes a complete object.
function withDefaults(stored: Partial<AccountSettings> | null | undefined): AccountSettings {
    return {
        ...DEFAULT_SETTINGS,
        ...(stored ?? {}),
        business_address: { ...DEFAULT_SETTINGS.business_address, ...(stored?.business_address ?? {}) },
        notifications: { ...DEFAULT_SETTINGS.notifications, ...(stored?.notifications ?? {}) },
        app_reminders: { ...DEFAULT_SETTINGS.app_reminders, ...(stored?.app_reminders ?? {}) },
    }
}

function validateAddress(addr: AccountSettings['business_address']): string | null {
    const errors = validateBusinessAddress(addr)
    const first = Object.values(errors)[0]
    return first ? `Business address: ${first}, or check "I don't have a fixed location".` : null
}

// ─── Shared primitives ────────────────────────────────────────────────────────

function BrandInput({
    value,
    onChange,
    placeholder,
    disabled,
    type = 'text',
}: {
    value: string
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void
    placeholder?: string
    disabled?: boolean
    type?: string
}) {
    return (
        <input
            type={type}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full rounded-xl px-3 py-2 text-sm outline-none transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
                border: '1px solid #E8E2D6',
                color: '#1A1818',
                backgroundColor: disabled ? '#FAF7F2' : '#FAFAFA',
            }}
            onFocus={e => { if (!disabled) e.currentTarget.style.boxShadow = '0 0 0 2px rgba(201,151,74,0.3)' }}
            onBlur={e => (e.currentTarget.style.boxShadow = 'none')}
        />
    )
}

function BrandCheckbox({
    checked,
    onChange,
    label,
    disabled,
}: {
    checked: boolean
    onChange: (v: boolean) => void
    label: string
    disabled?: boolean
}) {
    return (
        <label
            className="flex items-center gap-3 select-none"
            style={{ opacity: disabled ? 0.45 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
            <div
                className="w-4 h-4 rounded shrink-0 flex items-center justify-center transition-colors"
                style={{
                    border: `1.5px solid ${checked && !disabled ? '#0F0E0E' : '#E8E2D6'}`,
                    backgroundColor: checked && !disabled ? '#0F0E0E' : 'transparent',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                }}
                onClick={() => { if (!disabled) onChange(!checked) }}
            >
                {checked && !disabled && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                        <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                )}
            </div>
            <span className="text-sm" style={{ color: '#1A1818' }}>{label}</span>
        </label>
    )
}

function Section({
    title,
    description,
    children,
    last,
}: {
    title: string
    description?: string
    children: React.ReactNode
    last?: boolean
}) {
    return (
        <div
            className="py-5 flex flex-col gap-3 sm:flex-row sm:gap-8"
            style={{ borderBottom: last ? undefined : '1px solid #F0EBE3' }}
        >
            <div className="sm:w-48 shrink-0">
                <p className="text-sm font-semibold" style={{ color: '#1A1818' }}>{title}</p>
                {description && (
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: '#6F6863' }}>{description}</p>
                )}
            </div>
            <div className="flex-1 flex flex-col gap-2.5">{children}</div>
        </div>
    )
}

function UpgradePrompt({ onUpgrade, loading }: { onUpgrade: () => void; loading: boolean }) {
    return (
        <div
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
            style={{ backgroundColor: 'rgba(201,151,74,0.08)', border: '1px solid rgba(201,151,74,0.2)' }}
        >
            <Lock size={13} className="shrink-0" style={{ color: '#C9974A' }} />
            <p className="text-xs flex-1" style={{ color: '#6F6863' }}>
                This is a <strong style={{ color: '#1A1818' }}>Growth plan</strong> feature.
            </p>
            <button
                onClick={onUpgrade}
                disabled={loading}
                className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg transition-opacity disabled:opacity-50"
                style={{ backgroundColor: '#FC6161', color: 'white' }}
            >
                {loading ? <Loader2 size={11} className="animate-spin" /> : 'Upgrade →'}
            </button>
        </div>
    )
}

function StatusBadge({ label, color }: { label: string; color: 'green' | 'gold' | 'amber' | 'red' | 'neutral' }) {
    const colors = {
        green: { bg: 'rgba(34,197,94,0.1)', text: '#16a34a' },
        gold: { bg: 'rgba(201,151,74,0.12)', text: '#C9974A' },
        amber: { bg: 'rgba(245,158,11,0.1)', text: '#d97706' },
        red: { bg: 'rgba(252,97,97,0.1)', text: '#FC6161' },
        neutral: { bg: '#F0EBE3', text: '#6F6863' },
    }
    const { bg, text } = colors[color]
    return (
        <span
            className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: bg, color: text }}
        >
            {label}
        </span>
    )
}

function CancelDialog({
    open,
    onClose,
    onConfirm,
    loading,
    mode,
    periodEnd,
}: {
    open: boolean
    onClose: () => void
    onConfirm: () => void
    loading: boolean
    mode: 'trial' | 'subscription'
    periodEnd: number
}) {
    const fmt = (ts: number) =>
        new Date(ts * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    return (
        <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
            <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-sm rounded-2xl">
                <DialogHeader>
                    <DialogTitle style={{ fontFamily: SERIF, color: '#1A1818' }}>
                        {mode === 'trial' ? 'Cancel your trial?' : 'Cancel your subscription?'}
                    </DialogTitle>
                    <DialogDescription style={{ color: '#6F6863' }}>
                        {mode === 'trial'
                            ? `Your trial will end immediately and you'll be downgraded to the Starter plan.`
                            : `You'll keep Growth access until ${fmt(periodEnd)}, then be downgraded to Starter.`}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex gap-2 justify-end pt-2">
                    <Button variant="outline" onClick={onClose} disabled={loading} className="rounded-xl">
                        Keep plan
                    </Button>
                    <Button
                        onClick={onConfirm}
                        disabled={loading}
                        className="rounded-xl"
                        style={{ backgroundColor: '#FC6161', color: '#FFFFFF' }}
                    >
                        {loading && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        {mode === 'trial' ? 'Cancel trial' : 'Yes, cancel'}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}

// ─── Account section ──────────────────────────────────────────────────────────

function AccountSection({
    businessName,
    email,
    accountSettings,
    setEmail,
    setAccountSettings,
}: {
    businessName: string
    email: string
    accountSettings: AccountSettings
    setEmail: (v: string) => void
    setAccountSettings: React.Dispatch<React.SetStateAction<AccountSettings>>
}) {
    const addr = accountSettings.business_address

    const updateAddr = (key: keyof AccountSettings['business_address'], val: string | boolean) =>
        setAccountSettings(prev => ({
            ...prev,
            business_address: { ...prev.business_address, [key]: val },
        }))

    return (
        <div>
            <Section
                title="Business Name"
                description="Your public display name on AfroAllure. Contact support to change it."
            >
                <BrandInput value={businessName} disabled />
            </Section>

            <Section
                title="What you do"
                description="Service templates and wording (like Size and Length, or Shape and Length) follow this. Pick all that apply."
            >
                <div className="flex flex-wrap gap-2" data-testid="industries">
                    {INDUSTRIES.map(i => {
                        const current = parseIndustries(accountSettings.industries)
                        const on = (accountSettings.industries ?? []).length ? current.includes(i.id) : false
                        return (
                            <button key={i.id} type="button" aria-pressed={on}
                                onClick={() => setAccountSettings(prev => {
                                    const list = (prev.industries ?? []).filter(x => x !== i.id)
                                    return { ...prev, industries: on ? list : [...list, i.id] }
                                })}
                                className="rounded-full border px-3 py-1.5 text-xs font-medium"
                                style={on ? { background: '#1A1818', color: '#fff', borderColor: '#1A1818' } : { borderColor: '#E8E2D6' }}>
                                {i.label}
                            </button>
                        )
                    })}
                </div>
            </Section>

            <Section
                title="Email"
                description="Used for booking alerts and account communications."
            >
                <BrandInput type="email" value={email} onChange={e => setEmail(e.target.value)} />
            </Section>

            <Section
                title="Business Address"
                description="Shared with clients once they confirm their appointment. Toggle off if you travel to clients."
                last
            >
                <BrandCheckbox
                    checked={addr.no_address}
                    onChange={v => updateAddr('no_address', v)}
                    label="I don't have a fixed location"
                />
                {!addr.no_address && (
                    <div className="flex flex-col gap-2 mt-1">
                        <BrandInput
                            value={addr.line_1}
                            onChange={e => updateAddr('line_1', e.target.value)}
                            placeholder="Street address"
                        />
                        <BrandInput
                            value={addr.line_2}
                            onChange={e => updateAddr('line_2', e.target.value)}
                            placeholder="Apt, suite, unit (optional)"
                        />
                        <div className="grid grid-cols-3 gap-2">
                            <BrandInput
                                value={addr.city}
                                onChange={e => updateAddr('city', e.target.value)}
                                placeholder="City"
                            />
                            <BrandInput
                                value={addr.state}
                                onChange={e => updateAddr('state', e.target.value)}
                                placeholder="State"
                            />
                            <BrandInput
                                value={addr.zip_code}
                                onChange={e => updateAddr('zip_code', e.target.value)}
                                placeholder="ZIP"
                            />
                        </div>
                    </div>
                )}
            </Section>
        </div>
    )
}

// ─── Preferences section ──────────────────────────────────────────────────────

function PreferencesSection({
    accountSettings,
    setAccountSettings,
    planType,
    onUpgrade,
    upgradeLoading,
}: {
    accountSettings: AccountSettings
    setAccountSettings: React.Dispatch<React.SetStateAction<AccountSettings>>
    planType: 'STARTER' | 'GROWTH'
    onUpgrade: () => void
    upgradeLoading: boolean
}) {
    const isStarter = planType === 'STARTER'

    const updateNotif = (key: keyof AccountSettings['notifications'], val: boolean) =>
        setAccountSettings(prev => ({ ...prev, notifications: { ...prev.notifications, [key]: val } }))

    const updateReminder = (key: keyof AccountSettings['app_reminders'], val: boolean) =>
        setAccountSettings(prev => ({ ...prev, app_reminders: { ...prev.app_reminders, [key]: val } }))

    return (
        <div>
            <Section
                title="Booking Notifications"
                description="Email alerts you receive when clients book, cancel, or reschedule."
            >
                <BrandCheckbox
                    checked={accountSettings.notifications.email}
                    onChange={v => updateNotif('email', v)}
                    label="Email me when a client books or cancels"
                />
                {isStarter ? (
                    <UpgradePrompt onUpgrade={onUpgrade} loading={upgradeLoading} />
                ) : (
                    <>
                        <BrandCheckbox
                            checked={accountSettings.notifications.email_24}
                            onChange={v => updateNotif('email_24', v)}
                            label="Remind me 24 hours before each appointment"
                        />
                        <BrandCheckbox
                            checked={accountSettings.notifications.email_1}
                            onChange={v => updateNotif('email_1', v)}
                            label="Remind me 1 hour before each appointment"
                        />
                    </>
                )}
            </Section>

            <Section
                title="Client Reminders"
                description="Automatically email your clients before their upcoming appointments."
                last
            >
                {isStarter ? (
                    <UpgradePrompt onUpgrade={onUpgrade} loading={upgradeLoading} />
                ) : (
                    <>
                        <BrandCheckbox
                            checked={accountSettings.app_reminders.email_24}
                            onChange={v => updateReminder('email_24', v)}
                            label="Remind clients 24 hours before their appointment"
                        />
                        <BrandCheckbox
                            checked={accountSettings.app_reminders.email_1}
                            onChange={v => updateReminder('email_1', v)}
                            label="Remind clients 1 hour before their appointment"
                        />
                    </>
                )}
            </Section>
        </div>
    )
}

// ─── Subscription section ─────────────────────────────────────────────────────

function YearlySwitch({ subscription, onSubChange }: {
    subscription: SubscriptionInfo
    onSubChange: (s: SubscriptionInfo | null) => void
}) {
    const [switching, setSwitching] = useState(false)
    // Set when switching would end a monthly promo; the business confirms first.
    const [promoWarning, setPromoWarning] = useState('')
    if (subscription.interval === 'year' || subscription.cancel_at_period_end) return null
    const handleSwitch = async (dropPromo = false) => {
        setSwitching(true)
        try {
            const res = await switchGrowthInterval('year', { dropPromo })
            if (res.ok) {
                setPromoWarning('')
                onSubChange({ ...subscription, interval: 'year' })
                toast.success(subscription.status === 'trialing'
                    ? 'Switched to yearly. Nothing is charged until your trial ends.'
                    : 'Switched to yearly. The difference is prorated on your next invoice.')
            } else if (res.confirmDropPromo) {
                setPromoWarning(res.confirmDropPromo)
            } else {
                toast.error(res.error)
            }
        } catch {
            toast.error('Could not switch plans. Please try again.')
        } finally {
            setSwitching(false)
        }
    }
    return (
        <div
            className="rounded-xl px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between"
            style={{ backgroundColor: 'rgba(252,97,97,0.05)', border: '1px solid rgba(252,97,97,0.2)' }}
        >
            <p className="text-xs" style={{ color: '#1A1818' }}>
                Pay yearly: <strong>{dollars(GROWTH_YEARLY_CENTS)}/yr</strong> instead of {dollars(YEARLY_FULL_PRICE_CENTS)} —{' '}
                save {dollars(YEARLY_SAVINGS_CENTS)} ({YEARLY_SAVINGS_PERCENT}%), {YEARLY_FREE_MONTHS} months free.
            </p>
            {promoWarning ? (
                <div className="flex flex-col gap-2 sm:items-end">
                    <p className="text-xs" style={{ color: '#1A1818' }}>{promoWarning}</p>
                    <div className="flex gap-2">
                        <Button
                            onClick={() => handleSwitch(true)}
                            disabled={switching}
                            size="sm"
                            className="rounded-xl px-3 shrink-0"
                            style={{ backgroundColor: '#FC6161', color: '#FFFFFF', fontSize: '12px' }}
                        >
                            {switching && <Loader2 size={12} className="animate-spin mr-1.5" />}
                            Switch anyway
                        </Button>
                        <Button
                            onClick={() => setPromoWarning('')}
                            disabled={switching}
                            size="sm"
                            variant="ghost"
                            className="rounded-xl px-3 shrink-0"
                            style={{ fontSize: '12px' }}
                        >
                            Stay monthly
                        </Button>
                    </div>
                </div>
            ) : (
                <Button
                    onClick={() => handleSwitch()}
                    disabled={switching}
                    size="sm"
                    className="rounded-xl px-3 shrink-0"
                    style={{ backgroundColor: '#FC6161', color: '#FFFFFF', fontSize: '12px' }}
                >
                    {switching && <Loader2 size={12} className="animate-spin mr-1.5" />}
                    Switch to yearly
                </Button>
            )}
        </div>
    )
}


function SubscriptionSection({
    subscription,
    business,
    onSubChange,
}: {
    subscription: SubscriptionInfo | null
    business: Business
    onSubChange: (s: SubscriptionInfo | null) => void
}) {
    const router = useRouter()
    const [loading, setLoading] = useState<string | null>(null)
    const [showCancelConfirm, setShowCancelConfirm] = useState(false)

    const fmt = (ts: number) =>
        new Date(ts * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

    const handleCancel = async () => {
        if (!subscription) return
        setLoading('cancel')
        try {
            await cancelSubscription(subscription.id)
            onSubChange({ ...subscription, cancel_at_period_end: true })
            toast.success('Subscription will cancel at the end of your billing period.')
        } catch {
            toast.error('Failed to cancel. Please try again.')
        } finally {
            setLoading(null)
            setShowCancelConfirm(false)
        }
    }

    const handleReactivate = async () => {
        if (!subscription) return
        setLoading('reactivate')
        try {
            await reactivateSubscription(subscription.id)
            onSubChange({ ...subscription, cancel_at_period_end: false })
            toast.success('Subscription reactivated.')
        } catch {
            toast.error('Failed to reactivate. Please try again.')
        } finally {
            setLoading(null)
        }
    }

    const handlePortal = async () => {
        if (!business.stripe_customer_id) return
        setLoading('portal')
        try {
            const url = await createBillingPortalSession(business.stripe_customer_id)
            router.push(url)
        } catch {
            toast.error('Failed to open billing portal. Please try again.')
            setLoading(null)
        }
    }

    const { openUpgrade } = useUpgrade()
    const handleUpgrade = () => openUpgrade()

    // Lifetime (invite-only): Growth with no subscription to manage.
    if (isLifetime((business as any).subscription_status)) {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Growth</span>
                    <StatusBadge label="Lifetime access" color="green" />
                </div>
                <p className="text-xs" style={{ color: '#6F6863' }}>
                    Everything in Growth, including new features as they launch, with nothing to pay for the plan.
                    You pay only standard card processing ({STRIPE_PROCESSING_LABEL}) on payments, and the instant payout fee when you choose an instant payout.
                </p>
            </Section>
        )
    }

    // Starter / cancelled
    if (!subscription || subscription.status === 'canceled' || subscription.status === 'incomplete_expired') {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Starter</span>
                    <StatusBadge label="Free" color="neutral" />
                </div>
                <p className="text-xs" style={{ color: '#6F6863' }}>
                    Free, with {FREE_FEE_COPY} and up to {STARTER_LIMITS.bookingsPerMonth} bookings a month.
                    Growth has no platform fee (card processing only) and unlocks unlimited bookings, reminders, analytics,
                    loyalty, referrals and more —{' '}
                    {dollars(GROWTH_MONTHLY_CENTS)}/mo, or {dollars(GROWTH_YEARLY_CENTS)}/yr (save {YEARLY_SAVINGS_PERCENT}%).
                </p>
                <div>
                    <Button
                        onClick={handleUpgrade}
                        disabled={!!loading}
                        className="rounded-xl px-5"
                        style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontSize: '13px' }}
                    >
                        {loading === 'upgrade' && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        See Growth plans
                    </Button>
                </div>
            </Section>
        )
    }

    // Trialing
    if (subscription.status === 'trialing') {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Growth</span>
                    <StatusBadge label="Trial" color="gold" />
                </div>
                <p className="text-xs" style={{ color: '#6F6863' }}>
                    {subscription.interval === 'year' ? 'Yearly' : 'Monthly'} plan · free trial ends {fmt(subscription.trial_end!)}.
                    Add a payment method to keep Growth after your trial — you won&apos;t be charged before then.
                </p>
                <YearlySwitch subscription={subscription} onSubChange={onSubChange} />
                <div className="flex gap-2 flex-wrap">
                    <Button
                        onClick={handlePortal}
                        disabled={!!loading}
                        className="rounded-xl px-4"
                        style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontSize: '13px' }}
                    >
                        {loading === 'portal' && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        Add payment method
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => setShowCancelConfirm(true)}
                        disabled={!!loading}
                        className="rounded-xl px-4"
                        style={{ fontSize: '13px' }}
                    >
                        Cancel trial
                    </Button>
                </div>
                <CancelDialog
                    open={showCancelConfirm}
                    onClose={() => setShowCancelConfirm(false)}
                    onConfirm={handleCancel}
                    loading={loading === 'cancel'}
                    mode="trial"
                    periodEnd={subscription.trial_end!}
                />
            </Section>
        )
    }

    // Active, not cancelling
    if (subscription.status === 'active' && !subscription.cancel_at_period_end) {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Growth</span>
                    <StatusBadge label="Active" color="green" />
                </div>
                <p className="text-xs" style={{ color: '#6F6863' }}>
                    {subscription.interval === 'year' ? 'Yearly' : 'Monthly'} plan · next billing date: {fmt(subscription.current_period_end)}.
                </p>
                <YearlySwitch subscription={subscription} onSubChange={onSubChange} />
                <div className="flex gap-2 flex-wrap">
                    <Button
                        variant="outline"
                        onClick={handlePortal}
                        disabled={!!loading}
                        className="rounded-xl px-4"
                        style={{ fontSize: '13px' }}
                    >
                        {loading === 'portal' && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        Manage payment method
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => setShowCancelConfirm(true)}
                        disabled={!!loading}
                        className="rounded-xl px-4"
                        style={{ fontSize: '13px', color: '#FC6161', borderColor: '#FC6161' }}
                    >
                        Cancel subscription
                    </Button>
                </div>
                <CancelDialog
                    open={showCancelConfirm}
                    onClose={() => setShowCancelConfirm(false)}
                    onConfirm={handleCancel}
                    loading={loading === 'cancel'}
                    mode="subscription"
                    periodEnd={subscription.current_period_end}
                />
            </Section>
        )
    }

    // Active, cancelling at period end
    if (subscription.status === 'active' && subscription.cancel_at_period_end) {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Growth</span>
                    <StatusBadge label="Cancelling" color="amber" />
                </div>
                <div
                    className="rounded-xl px-3 py-2.5"
                    style={{ backgroundColor: 'rgba(201,151,74,0.08)', border: '1px solid rgba(201,151,74,0.25)' }}
                >
                    <p className="text-xs" style={{ color: '#6F6863' }}>
                        Your subscription will be cancelled on{' '}
                        <strong style={{ color: '#1A1818' }}>{fmt(subscription.current_period_end)}</strong>.
                        You have full access until then.
                    </p>
                </div>
                <div className="flex gap-2 flex-wrap">
                    <Button
                        onClick={handleReactivate}
                        disabled={!!loading}
                        className="rounded-xl px-4"
                        style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontSize: '13px' }}
                    >
                        {loading === 'reactivate' && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        Reactivate subscription
                    </Button>
                    <Button
                        variant="outline"
                        onClick={handlePortal}
                        disabled={!!loading}
                        className="rounded-xl px-4"
                        style={{ fontSize: '13px' }}
                    >
                        {loading === 'portal' && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        Manage payment method
                    </Button>
                </div>
            </Section>
        )
    }

    // Paused (trial ended, no payment method)
    if (subscription.status === 'paused') {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Growth</span>
                    <StatusBadge label="Paused" color="amber" />
                </div>
                <div
                    className="rounded-xl px-3 py-2.5"
                    style={{ backgroundColor: 'rgba(201,151,74,0.08)', border: '1px solid rgba(201,151,74,0.25)' }}
                >
                    <p className="text-xs" style={{ color: '#6F6863' }}>
                        Your trial ended without a payment method, so you&apos;re on Starter for now.
                        Choose a plan to get Growth back.
                    </p>
                </div>
                <div>
                    <Button
                        onClick={handleUpgrade}
                        disabled={!!loading}
                        className="rounded-xl px-5"
                        style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontSize: '13px' }}
                    >
                        Choose a plan
                    </Button>
                </div>
            </Section>
        )
    }

    // Past due
    if (subscription.status === 'past_due') {
        return (
            <Section title="Current Plan" last>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold" style={{ color: '#1A1818' }}>Growth</span>
                    <StatusBadge label="Payment failed" color="red" />
                </div>
                <div
                    className="rounded-xl px-3 py-2.5"
                    style={{ backgroundColor: 'rgba(252,97,97,0.08)', border: '1px solid rgba(252,97,97,0.25)' }}
                >
                    <p className="text-xs" style={{ color: '#6F6863' }}>
                        Your last payment failed. Update your payment method to keep your Growth access.
                    </p>
                </div>
                <div>
                    <Button
                        onClick={handlePortal}
                        disabled={!!loading}
                        className="rounded-xl px-5"
                        style={{ backgroundColor: '#FC6161', color: '#FFFFFF', fontSize: '13px' }}
                    >
                        {loading === 'portal' && <Loader2 size={13} className="animate-spin mr-1.5" />}
                        Update payment method
                    </Button>
                </div>
            </Section>
        )
    }

    return null
}

// ─── Main component ───────────────────────────────────────────────────────────

type Tab = 'account' | 'preferences' | 'subscription'

const TABS: { key: Tab; label: string }[] = [
    { key: 'account', label: 'Account' },
    { key: 'preferences', label: 'Preferences' },
    { key: 'subscription', label: 'Subscription' },
]

export default function SettingsClient({
    business,
    subscription: initialSubscription,
}: {
    business: Business
    subscription: SubscriptionInfo | null
}) {
    const router = useRouter()
    const [activeTab, setActiveTab] = useState<Tab>('account')
    const [accountSettings, setAccountSettings] = useState<AccountSettings>(
        withDefaults(business.account_settings as unknown as Partial<AccountSettings>)
    )
    const [currentEmail, setCurrentEmail] = useState(business.email)
    const [saving, setSaving] = useState(false)
    const [upgradeLoading, setUpgradeLoading] = useState(false)
    const [subscription, setSubscription] = useState<SubscriptionInfo | null>(initialSubscription)

    const handleSave = async () => {
        const addressError = validateAddress(accountSettings.business_address)
        if (addressError) {
            setActiveTab('account')
            toast.error(addressError)
            return
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(currentEmail.trim())) {
            setActiveTab('account')
            toast.error('Please enter a valid email address.')
            return
        }
        setSaving(true)
        try {
            const result = await saveAccountSettings(
                { ...accountSettings, business_address: normalizeBusinessAddress(accountSettings.business_address) },
                business.business_id,
                currentEmail
            )
            if (!result.ok) {
                toast.error(result.error || 'Failed to save settings. Please try again.')
            } else {
                setAccountSettings(withDefaults(result.accountSettings))
                setCurrentEmail(result.email)
                toast.success('Settings saved.')
                router.refresh()
            }
        } catch {
            toast.error('Something went wrong. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    const { openUpgrade } = useUpgrade()
    const handleUpgrade = () => openUpgrade()

    const showSaveFooter = activeTab !== 'subscription'

    return (
        <div className="p-4 sm:p-6 max-w-3xl">
            {/* Page header */}
            <div className="mb-6">
                <h1 className="text-lg font-semibold" style={{ fontFamily: SERIF, color: '#1A1818' }}>
                    Settings
                </h1>
                <p className="text-sm mt-0.5" style={{ color: '#6F6863' }}>
                    Manage your account details, notification preferences, and subscription.
                </p>
            </div>

            {/* Card */}
            <div
                className="rounded-2xl overflow-hidden"
                style={{ border: '1px solid #E8E2D6', backgroundColor: '#FFFFFF' }}
            >
                {/* Tab nav */}
                <div className="flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ borderBottom: '1px solid #E8E2D6', backgroundColor: '#FAF7F2' }}>
                    {TABS.map(tab => {
                        const active = activeTab === tab.key
                        return (
                            <button
                                key={tab.key}
                                onClick={(e) => { setActiveTab(tab.key); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }) }}
                                className="relative shrink-0 whitespace-nowrap px-4 sm:px-5 py-3 transition-colors"
                                style={{ color: active ? '#1A1818' : '#6F6863', fontSize: '13px', fontWeight: active ? 600 : 400 }}
                            >
                                {tab.label}
                                {active && (
                                    <span
                                        className="absolute bottom-0 left-0 right-0 h-0.5"
                                        style={{ backgroundColor: '#0F0E0E' }}
                                    />
                                )}
                            </button>
                        )
                    })}
                </div>

                {/* Section content */}
                <div className="px-5 sm:px-6">
                    {activeTab === 'account' && (
                        <AccountSection
                            businessName={business.business_name}
                            email={currentEmail}
                            accountSettings={accountSettings}
                            setEmail={setCurrentEmail}
                            setAccountSettings={setAccountSettings}
                        />
                    )}
                    {activeTab === 'preferences' && (
                        <PreferencesSection
                            accountSettings={accountSettings}
                            setAccountSettings={setAccountSettings}
                            planType={effectivePlanType(business.plan_type)}
                            onUpgrade={handleUpgrade}
                            upgradeLoading={upgradeLoading}
                        />
                    )}
                    {activeTab === 'subscription' && (
                        <>
                            <SubscriptionSection
                                subscription={subscription}
                                business={business}
                                onSubChange={setSubscription}
                            />
                            <SmsAddonSection onUpgrade={handleUpgrade} />
                        </>
                    )}
                </div>

                {/* Footer — hidden on subscription tab since actions are immediate */}
                {showSaveFooter && (
                    <div
                        className="flex justify-end px-5 sm:px-6 py-4"
                        style={{ borderTop: '1px solid #E8E2D6' }}
                    >
                        <Button
                            onClick={handleSave}
                            disabled={saving}
                            className="rounded-xl px-5"
                            style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontSize: '13px' }}
                        >
                            {saving && <Loader2 size={13} className="animate-spin mr-1.5" />}
                            Save Changes
                        </Button>
                    </div>
                )}
            </div>
        </div>
    )
}
