'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CalendarCheck, Bell, CreditCard, Globe, Loader2 } from 'lucide-react'
import { IconBuildingStore } from '@tabler/icons-react'
import { validateBusinessAddress } from '@/lib/businessAddress'
import { STARTER_LIMITS } from '@/features/billing/plans'
import { BRAND, SERIF, StepHeader, StepsOutsideDialog, TextField } from '@/features/welcomeSetup/components/shared'
import { LocationStep } from '@/features/welcomeSetup/components/steps/LocationStep'
import { HoursStep } from '@/features/welcomeSetup/components/steps/HoursStep'
import { ServicesStep } from '@/features/welcomeSetup/components/steps/ServicesStep'
import { blankDraft } from '@/features/welcomeSetup/serviceDrafts'
import { GUEST_STEPS, MAX_BUSINESS_NAME, stepProblem, type GuestSetup, type GuestStep } from '../guestSite'

/**
 * What a free booking site needs before the builder opens: business name,
 * location, weekly hours and services. The steps are the welcome setup's, so
 * the answers carry straight into the account. It can't be dismissed until
 * the setup is complete; later, "Edit details" reopens it with Cancel.
 */
export function SetupModal({ setup, step, onStep, onChange, onDone, onCancel, loginHref }: {
    setup: GuestSetup
    step: GuestStep
    onStep: (step: GuestStep) => void
    onChange: (setup: GuestSetup) => void
    onDone: () => void
    /** Set when editing details from the builder: closes without changes being required. */
    onCancel?: () => void
    loginHref: string
}) {
    const [error, setError] = useState<string | null>(null)
    const [showProblems, setShowProblems] = useState(false)
    const [openServiceId, setOpenServiceId] = useState<string | null>(null)
    const [finishing, setFinishing] = useState(false)
    const body = useRef<HTMLDivElement>(null)
    const index = GUEST_STEPS.indexOf(step)
    const last = index === GUEST_STEPS.length - 1

    // A new step starts at its top, with focus in the dialog for keyboard and screen-reader users.
    useEffect(() => {
        body.current?.scrollTo({ top: 0 })
        body.current?.focus({ preventScroll: true })
        setError(null)
        setShowProblems(false)
    }, [step])

    // The services step starts with one empty service, open, to fill in.
    useEffect(() => {
        if (step !== 'services' || setup.services.length) return
        const first = blankDraft(setup.schedule.id)
        onChange({ ...setup, services: [first] })
        setOpenServiceId(first.form.id)
    }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

    const next = () => {
        const problem = stepProblem(step, setup)
        if (problem) {
            setShowProblems(true)
            setError(problem)
            if (step === 'services') {
                const bad = setup.services.find(d => problem.startsWith(d.form.name.trim() || 'A service'))
                if (bad) setOpenServiceId(bad.form.id)
            }
            return
        }
        if (last) {
            setFinishing(true)
            onDone()
            return
        }
        onStep(GUEST_STEPS[index + 1])
    }

    const addressErrors = showProblems ? validateBusinessAddress(setup.address, { required: true }) : {}
    const wide = step === 'hours' || step === 'services'

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="free-site-step-title"
                className={`flex max-h-[90dvh] w-full ${wide ? 'max-w-2xl' : 'max-w-xl'} flex-col overflow-hidden rounded-2xl`}
                style={{ border: `1px solid ${BRAND.border}`, backgroundColor: '#FFFFFF', boxShadow: '0 30px 80px -30px rgba(0,0,0,.5)' }}
            >
                <div ref={body} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto p-5 outline-none sm:p-7">
                    <StepsOutsideDialog>
                        <div id="free-site-step-title" className="sr-only">{STEP_TITLES[step]}</div>
                        {step === 'intro' && <Intro loginHref={loginHref} />}
                        {step === 'business' && (
                            <div className="flex flex-col gap-4">
                                <StepHeader icon={IconBuildingStore} eyebrow="Your business" title="What’s your business called?" tone="coral">
                                    It goes at the top of your site, and clients see it when they book. You can change it later.
                                </StepHeader>
                                <TextField
                                    label="Business name"
                                    value={setup.businessName}
                                    maxLength={MAX_BUSINESS_NAME}
                                    autoComplete="organization"
                                    placeholder="e.g. Braids by Kayla"
                                    error={showProblems ? stepProblem('business', setup) ?? undefined : undefined}
                                    onChange={v => { onChange({ ...setup, businessName: v }); setError(null) }}
                                    onKeyDown={e => { if (e.key === 'Enter') next() }}
                                />
                            </div>
                        )}
                        {step === 'location' && (
                            <LocationStep
                                address={setup.address}
                                errors={addressErrors}
                                onChange={(key, value) => { onChange({ ...setup, address: { ...setup.address, [key]: value } }); setError(null) }}
                            />
                        )}
                        {step === 'hours' && (
                            <HoursStep
                                schedules={[setup.schedule]}
                                planType="STARTER"
                                onChange={schedules => { if (schedules[0]) onChange({ ...setup, schedule: schedules[0] }); setError(null) }}
                            />
                        )}
                        {step === 'services' && (
                            <ServicesStep
                                drafts={setup.services}
                                schedules={[setup.schedule]}
                                openId={openServiceId}
                                showProblems={showProblems}
                                onOpen={setOpenServiceId}
                                onChange={services => { onChange({ ...setup, services }); setError(null) }}
                            />
                        )}
                    </StepsOutsideDialog>
                </div>

                <div className="flex flex-col gap-3 px-5 py-4 sm:px-7" style={{ borderTop: `1px solid ${BRAND.border}`, backgroundColor: BRAND.cream }}>
                    {error && <p role="alert" className="text-xs" style={{ color: BRAND.error }}>{error}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5" aria-label={`Step ${index + 1} of ${GUEST_STEPS.length}`}>
                            {GUEST_STEPS.map((s, i) => (
                                <span key={s} className="h-1.5 rounded-full transition-all"
                                    style={{ width: i === index ? 18 : 6, backgroundColor: i <= index ? BRAND.dark : BRAND.border }} />
                            ))}
                        </div>
                        <div className="ml-auto flex shrink-0 items-center gap-2">
                            {onCancel && (
                                <button type="button" onClick={onCancel} className="h-9 rounded-full px-3 text-sm font-medium" style={{ color: BRAND.warm }}>
                                    Cancel
                                </button>
                            )}
                            {index > (onCancel ? 1 : 0) && (
                                <button
                                    type="button"
                                    onClick={() => onStep(GUEST_STEPS[index - 1])}
                                    className="flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium"
                                    style={{ border: `1px solid ${BRAND.border}`, color: BRAND.ink, backgroundColor: '#FFFFFF' }}
                                >
                                    <ArrowLeft size={14} /> Back
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={next}
                                disabled={finishing}
                                className="flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium disabled:opacity-60"
                                style={{ backgroundColor: step === 'intro' || last ? BRAND.coral : BRAND.dark, color: '#FFFFFF' }}
                            >
                                {finishing && <Loader2 size={14} className="animate-spin" />}
                                {step === 'intro' ? 'Start building' : last ? (onCancel ? 'Save details' : 'Build my site') : 'Continue'}
                                {!finishing && <ArrowRight size={14} />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

const STEP_TITLES: Record<GuestStep, string> = {
    intro: 'Your free booking website',
    business: 'Your business name',
    location: 'Your location',
    hours: 'Your hours',
    services: 'Your services',
}

const INCLUDED = [
    { icon: CalendarCheck, title: 'Online booking, day and night', text: 'Clients pick a service and a time that fits your hours. It lands straight in your calendar.' },
    { icon: Bell, title: 'Confirmations and reminders', text: 'Clients get emails when they book and before they come, so fewer people forget.' },
    { icon: Globe, title: 'Your own link', text: 'A web address with your name on it, ready for your Instagram bio and DMs.' },
    { icon: CreditCard, title: 'Deposits and card payments', text: 'Turn them on whenever you like by connecting payouts in your dashboard.' },
]

/** First screen: what they're getting, and that publishing needs a free account. */
function Intro({ loginHref }: { loginHref: string }) {
    return (
        <div className="flex flex-col gap-5">
            <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: BRAND.coral }}>Free booking website</p>
                <h1 className="mt-1" style={{ fontFamily: SERIF, fontSize: 26, color: BRAND.ink, lineHeight: 1.2 }}>
                    A booking website that’s free, with a full booking system behind it
                </h1>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: BRAND.warm }}>
                    This isn’t just a page. Every site comes with the AfroAllure booking system, so clients can book you
                    from it right away. Answer four quick questions and we’ll build your site from them.
                </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
                {INCLUDED.map(({ icon: Icon, title, text }) => (
                    <li key={title} className="flex gap-3 rounded-xl p-3" style={{ backgroundColor: BRAND.cream, border: `1px solid ${BRAND.border}` }}>
                        <Icon size={18} className="mt-0.5 shrink-0" color={BRAND.gold} aria-hidden />
                        <div>
                            <p className="text-sm font-semibold" style={{ color: BRAND.ink }}>{title}</p>
                            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: BRAND.warm }}>{text}</p>
                        </div>
                    </li>
                ))}
            </ul>
            <p className="rounded-xl px-3.5 py-3 text-sm leading-relaxed" style={{ backgroundColor: 'rgba(252,97,97,0.08)', color: BRAND.ink }}>
                <strong>Publishing needs a free account.</strong> Build and preview as much as you like first. When you’re
                happy, create your account to put the site live and start taking bookings. The free Starter plan
                includes up to {STARTER_LIMITS.bookingsPerMonth} bookings a month.
            </p>
            <p className="text-xs" style={{ color: BRAND.warm }}>
                Already have an account?{' '}
                <Link href={loginHref} className="font-semibold underline" style={{ color: '#C83737' }}>Log in to your website builder</Link>
            </p>
        </div>
    )
}
