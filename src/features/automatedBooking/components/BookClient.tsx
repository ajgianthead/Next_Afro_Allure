"use client"
import Image from 'next/image'
import { describeLateFee, parseLateFee } from "@/features/lateFees/lateFee";
import React, { Dispatch, SetStateAction, useEffect, useState } from 'react'
import { ArrowLeftCircleIcon, Check, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { businessSitePath } from '@/lib/businessHost'
import { DateTime } from 'luxon'
import { createAppointmentAction } from '@/features/shared/appointments/actions'
import { BookingData, BookingWrapper } from '@/features/automatedBooking/context/BookingDataContext';
import type { PublicPricing } from '@/features/deals/server/load';
import { PublicBusinessType } from '@/lib/businessUser/BusinessUser';
import type { BusyInterval } from '@/features/shared/appointments/busyIntervals';
import { AvailabilityType } from '@/features/availability/server/models/Availability';
import { ServiceType } from '@/lib/service/Service';
import { BusinessPolicyType } from '@/lib/businessPolicy/BusinessPolicy';
import { ServiceSelection } from './ServiceSelection';
import { DateTimePicker } from './DateTimePicker';
import { ClientInfo } from './ClientInfomation';
import { useBookingTerms } from './BookingAgreements';
import { policyLines } from '@/features/refunds/policy';
import { DepositPayment } from './DepositPayment';
import { useBooking } from '../hooks/useBookingData'
import { BOOKING_SELECTION_KEY, BOOKING_SESSION_KEY, canResumeBookingSession, clearBookingProgress, quoteForBooking, selectedServiceText } from '../hooks/useBookingQuote'
import { parseStyleOptions } from '@/features/services/pricing'
import { createBookingSessionAction, updateDateTimeAction, updateClientInfoAction, getBookingSessionAction } from '../server'
import { BookingStepper, STEP_ENTER_CLASS } from './BookingStepper'
import type { StepStyle } from '../stepStyles'
import { useTurnstile } from '@/lib/abuse/useTurnstile'
import { DEFAULT_BOOKING_THEME, type BookingTheme } from '@/features/automatedBooking/types/theme'
import { siteFontWeights } from '@/features/siteBuilder/themes'
import { useRouter } from 'next/navigation'
import { getReferralOfferAction, type ReferralOffer } from '@/features/referrals/server/offer'
import { clearStoredReferral, rememberReferralFromUrl, storedReferralCode } from '@/features/referrals/clientStorage'

export function BookClient({ businessData, availabilities, appointments, services, policy, bookingLimitReached, themeData, preSelectedServiceId, waitlistEnabled, smsEnabled, categories, pricing, stepStyle = 'classic' }: {
    businessData: PublicBusinessType,
    availabilities: AvailabilityType[],
    appointments: BusyInterval[],
    services: ServiceType[],
    policy: BusinessPolicyType,
    bookingLimitReached?: boolean
    themeData?: BookingTheme | null
    preSelectedServiceId?: string
    /** Clients can ask to hear about openings. */
    waitlistEnabled?: boolean
    /** The business is on Growth with client texts on, and texting is set up, so clients can opt in. */
    smsEnabled?: boolean
    categories?: { id: string; name: string }[]
    pricing?: PublicPricing | null
    /** Booking page → Step style. */
    stepStyle?: StepStyle
}) {
    return (
        <BookingWrapper businessData={businessData} availabilities={availabilities} appointments={appointments} services={services} policy={policy} waitlistEnabled={!!waitlistEnabled} smsEnabled={!!smsEnabled} categories={categories} pricing={pricing}>
            <Book businessName={businessData.urlName} businessData={businessData} bookingLimitReachedInitial={bookingLimitReached} themeData={themeData} preSelectedServiceId={preSelectedServiceId} stepStyle={stepStyle} />
        </BookingWrapper>
    )
}

function BookingFullMessage({ businessData }: { businessData: PublicBusinessType }) {
    return (
        <div className="flex flex-col items-center text-center py-16 px-6 max-w-md mx-auto">
            <div className="w-14 h-14 rounded-full flex items-center justify-center mb-5" style={{ backgroundColor: 'var(--t-bg)' }}>
                <ArrowLeftCircleIcon size={22} style={{ color: 'var(--t-accent)' }} />
            </div>
            <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--t-text)' }}>
                This stylist&apos;s booking slots are currently full for this month
            </h2>
            <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--t-muted)' }}>
                Please reach out to them directly to get on their waitlist.
            </p>
            {(businessData as any).email && (
                <a
                    href={`mailto:${(businessData as any).email}`}
                    className="text-sm font-medium underline-offset-2 hover:underline"
                    style={{ color: 'var(--t-accent)' }}
                >
                    {(businessData as any).email}
                </a>
            )}
        </div>
    )
}

function BookingCheckbox({
    id,
    checked,
    onChange,
    children,
}: {
    id: string
    checked: boolean
    onChange: (v: boolean) => void
    children: React.ReactNode
}) {
    return (
        <label htmlFor={id} className="flex items-start gap-3 cursor-pointer select-none">
            <button
                id={id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className="shrink-0 flex items-center justify-center rounded-md transition-colors mt-0.5"
                style={{
                    width: 18, height: 18,
                    border: checked ? 'none' : '1.5px solid var(--t-primary)',
                    backgroundColor: checked ? 'var(--t-primary)' : 'transparent',
                }}
            >
                {checked && <Check size={11} color="var(--t-primary-text)" strokeWidth={3} />}
            </button>
            <span className="text-xs leading-relaxed" style={{ color: 'var(--t-muted)' }}>
                {children}
            </span>
        </label>
    )
}

function PreSelectionBar({ onChangeService }: { onChangeService: () => void }) {
    const { data } = useBooking()
    const service = data.services.find((s: any) => s.id === data.selectedService)
    // Same price the server charges: the size/length price, braiding hair and add-ons (cents).
    const text = selectedServiceText(data)
    if (!service || !text) return null
    const priceText = text.price
    const optionsText = text.options

    return (
        <div
            className="flex items-center justify-between px-4 py-3 mb-4"
            style={{
                backgroundColor: 'var(--t-card)',
                border: '1px solid var(--t-border)',
                borderRadius: 'var(--t-card-r)',
            }}
        >
            <div>
                <span className="text-sm font-semibold" style={{ color: 'var(--t-text)' }}>{service.name}</span>
                <span className="text-sm" style={{ color: 'var(--t-muted)' }}> · {priceText}</span>
                {optionsText && <div style={{ color: 'var(--t-muted)', fontSize: 12, marginTop: 2 }}>{optionsText}</div>}
                {(data.selectedAddons ?? []).length > 0 && (
                    <div style={{ color: 'var(--t-muted)', fontSize: 12, marginTop: 2 }}>
                        {(data.selectedAddons ?? []).map((id: string) => {
                            const addon = (service as any).addons?.find((a: any) => a.id === id)
                            return addon ? <span key={id} style={{ marginRight: 8 }}>{addon.name}</span> : null
                        })}
                    </div>
                )}
            </div>
            <button
                onClick={onChangeService}
                className="min-h-11 text-xs font-medium transition-opacity hover:opacity-70 ml-4 shrink-0"
                style={{ color: 'var(--t-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
                Change service
            </button>
        </div>
    )
}

const Book = ({ businessName, businessData, bookingLimitReachedInitial, themeData, preSelectedServiceId, stepStyle }: {
    businessName: string
    businessData: PublicBusinessType
    bookingLimitReachedInitial?: boolean
    themeData?: BookingTheme | null
    preSelectedServiceId?: string
    stepStyle: StepStyle
}) => {
    const theme = { ...DEFAULT_BOOKING_THEME, ...themeData }
    // A referral link (?ref=CODE): remember it and show the friend what they get.
    const [referralOffer, setReferralOffer] = useState<ReferralOffer | null>(null)
    useEffect(() => {
        const code = rememberReferralFromUrl(businessName)
        if (code) getReferralOfferAction(businessData.id, code).then(setReferralOffer).catch(() => { })
    }, [businessName, businessData.id])
    // Links stay on the host the client is on (kayla.afroallure.co or the app
    // domain). Resolved after mount so server and client render the same HTML.
    const [siteHost, setSiteHost] = useState<string | null>(null)
    useEffect(() => { setSiteHost(window.location.host) }, [])
    const sitePath = (path: string) => businessSitePath(businessName, path, siteHost ?? window.location.host)

    useEffect(() => {
        const font = theme.fontFamily
        if (!font) return
        const id = `gfont-${font.replace(/\s+/g, '-').toLowerCase()}`
        if (document.getElementById(id)) return
        const link = document.createElement('link')
        link.id = id
        link.rel = 'stylesheet'
        // Single-weight display fonts (Anton, Bebas Neue…) fail to load if
        // weights they don't have are requested.
        const weights = siteFontWeights(font) ?? [400, 500, 600, 700]
        link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font)}:wght@${weights.join(';')}&display=swap`
        document.head.appendChild(link)
    }, [theme.fontFamily])

    const { data, setData }: { data: BookingData, setData: Dispatch<SetStateAction<BookingData>> } = useBooking();
    const [activeStep, setActiveStep] = useState<number>(0);
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [agreedAfroAllure, setAgreedAfroAllure] = useState<boolean>(false)
    const [agreedBusiness, setAgreedBusiness] = useState<boolean>(false)
    const [bookingLimitReached, setBookingLimitReached] = useState<boolean>(bookingLimitReachedInitial ?? false)
    const [submitting, setSubmitting] = useState<boolean>(false)
    /** Saving a step, so a second tap on Next can't skip one. */
    const [moving, setMoving] = useState<boolean>(false)
    // Agreements ticked (and a card saved when the policy needs one).
    const terms = useBookingTerms()
    const [error, setError] = useState<string>("")
    const [openErrorDialog, setOpenErrorDialog] = useState<boolean>(false)
    const [rbbOpen, setRbbOpen] = useState(false)
    const [rbbAccepted, setRbbAccepted] = useState<boolean>(false)
    const [preSelected, setPreSelected] = useState(false)
    // Bot check on the final "Book Appointment" (no-deposit bookings).
    const { turnstile, getToken: getTurnstileToken } = useTurnstile('booking')
    // Set when a website-picked service is confirmed in its sheet; acted on once the choice is saved.
    const [advanceAfterSelect, setAdvanceAfterSelect] = useState(false)
    const router = useRouter()

    // The business accepts or declines each booking itself (only without a deposit).
    const approval = !!data.booking_policy?.manualApproval && !data.booking_policy.deposit.enabled

    const steps = !data.booking_policy ? [] : data.booking_policy.deposit.enabled
        ? ["Service", "Date & Time", "Contact", "Deposit"]
        : ["Service", "Date & Time", "Contact"]

    useEffect(() => {
        setRbbOpen(data.booking_policy?.readBeforeBooking?.length > 0 || !!data.booking_policy?.refundPolicy)
    }, [data.booking_policy])

    useEffect(() => {
        // Opening a referral link starts a new booking (it's a new person on this
        // device); otherwise an unfinished booking for this business is picked
        // back up. The code itself is remembered above, so ?ref= comes off the
        // address and a reload mid-booking doesn't start over.
        const url = new URL(window.location.href)
        if (url.searchParams.get('ref')) {
            clearBookingProgress()
            url.searchParams.delete('ref')
            window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
        }
        const sessionId = typeof window !== 'undefined' ? localStorage.getItem(BOOKING_SESSION_KEY) : null

        if (preSelectedServiceId) {
            if (sessionId) localStorage.removeItem(BOOKING_SESSION_KEY)
            localStorage.removeItem(BOOKING_SELECTION_KEY)
            // A service with size/length pricing or add-ons needs the client's
            // choices first, so its details sheet opens; otherwise straight to Date & Time.
            const picked = data.services.find(s => s.id === preSelectedServiceId)
            const needsChoices = !!picked && (!!parseStyleOptions(picked.style_options) || ((picked.addons as any[]) ?? []).length > 0)
            createBookingSessionAction(data.business_id, preSelectedServiceId).then((session) => {
                localStorage.setItem(BOOKING_SESSION_KEY, session.id!)
                setData((prev) => ({
                    ...prev,
                    selectedService: preSelectedServiceId,
                    styleSelection: null,
                    selectedAddons: [],
                    focusServiceId: needsChoices ? preSelectedServiceId : '',
                    bookingSession: {
                        id: session.id,
                        businessId: session.business_id,
                        serviceId: session.service_id,
                        selectDateTime: session.selected_datetime,
                        clientInfo: session.clientInfo as any,
                        status: session.status,
                        metaData: session.metadata as any,
                        amountDue: session.amount,
                        currency: session.currency!,
                        expiresAt: session.expires_at,
                        confirmedAt: session.confirmed_at,
                        paymentIntentId: session.payment_intent_id,
                        updatedAt: session.updated_at!,
                    }
                }))
                setPreSelected(true)
                setActiveStep(needsChoices ? 0 : 1)
                setIsLoading(false)
            }).catch(() => {
                // Couldn't start a session: fall back to the normal flow with the sheet open.
                setData((prev) => ({ ...prev, focusServiceId: preSelectedServiceId }))
                setIsLoading(false)
            })
            return
        }

        if (!sessionId) {
            setData((prev) => ({ ...prev, bookingSession: null }))
            setIsLoading(false)
            return
        }

        // Size/length/hair and add-ons aren't on the booking session; they're
        // kept in localStorage next to the session id.
        let saved: { serviceId?: string; styleSelection?: any; selectedAddons?: string[] } = {}
        try { saved = JSON.parse(localStorage.getItem(BOOKING_SELECTION_KEY) ?? '{}') } catch { saved = {} }

        const startFresh = () => {
            clearBookingProgress()
            setData((prev) => ({ ...prev, bookingSession: null }))
            setIsLoading(false)
        }
        getBookingSessionAction(sessionId).then((sessionData) => {
            // Gone, finished, expired, or another business's booking: don't reuse it.
            if (!sessionData || !canResumeBookingSession(sessionData, data.business_id)) { startFresh(); return }
            setData((prev) => {
                const sameService = saved.serviceId === sessionData.serviceId
                const restored = {
                    ...prev,
                    selectedService: sessionData.serviceId!,
                    styleSelection: sameService ? saved.styleSelection ?? null : null,
                    selectedAddons: sameService ? saved.selectedAddons ?? [] : [],
                }
                const minutes = quoteForBooking(restored).quote?.durationMinutes
                    ?? prev.services.find((s) => s.id === sessionData.serviceId!)?.length ?? 0
                return {
                ...restored,
                selectedDateTime: {
                    start: sessionData.selectDateTime!,
                    end: DateTime.fromISO(sessionData.selectDateTime!).plus({ minutes }).toISO()!
                },
                options: { ...prev.options, clientSecret: sessionData.paymentIntentId },
                clientInfo: sessionData.clientInfo as any,
                bookingSession: sessionData,
            }})
            if (sessionData.status === 'initiated') setActiveStep(1)
            else if (sessionData.status === 'date_selected') setActiveStep(2)
            else if (sessionData.status === 'details_completed') setActiveStep(data.booking_policy.deposit.enabled ? 3 : 2)
            else setActiveStep(0)
            setIsLoading(false)
        }).catch(startFresh)
    }, [])

    const renderActiveStep = () => {
        const sharedProps = { setRbbOpen, setAgreedAfroAllure, setAgreedBusiness, agreedAfroAllure, agreedBusiness }
        switch (activeStep) {
            case 0: return <ServiceSelection onConfirm={() => { if (preSelected) setAdvanceAfterSelect(true) }} />
            case 1: return <DateTimePicker />
            case 2: return <ClientInfo {...sharedProps} />
            case 3: return <DepositPayment {...sharedProps} setError={setError} setOpenErrorDialog={setOpenErrorDialog} />
            default: return null
        }
    }

    const handleSubmit = async () => {
        const { firstName, lastName, email, phoneNumber } = data.clientInfo
        if (!firstName || !lastName || !email || !phoneNumber) {
            setError("Please fill in all contact information fields")
            setOpenErrorDialog(true)
            return false
        }
        const res = await createAppointmentAction({
            business: data.business_id,
            start: data.selectedDateTime.start!,
            end: data.selectedDateTime.end!,
            status: "CONFIRMED",
            client_metadata: data.clientInfo,
            service_data: data.services.filter((service) => service.id === data.selectedService)[0],
            policy_id: data.booking_policy.id,
            require_deposit: false,
            paid_deposit: false,
            deposit_charge_id: "",
            reschedules: data.booking_policy.rescheduleLimit,
            deposit_price: null,
            selected_addons: data.selectedAddons,
            style_selection: data.styleSelection,
            acknowledged: data.acknowledged,
            referral_code: storedReferralCode(businessName) || null,
            reward_code: data.rewardCode || null,
            turnstile_token: await getTurnstileToken(),
            agreements: data.agreements,
            setup_intent_id: data.setupIntentId || null,
        })
        if ('blocked' in res && res.blocked) {
            setError(res.blocked)
            setOpenErrorDialog(true)
            return false
        }
        clearBookingProgress()
        clearStoredReferral(businessName)
        return { requested: 'requested' in res && !!res.requested }
    }

    const startSession = async () => {
        const session = await createBookingSessionAction(data.business_id, data.selectedService)
        localStorage.setItem(BOOKING_SESSION_KEY, session.id!)
        setData((prev) => ({
            ...prev, bookingSession: {
                id: session.id,
                businessId: session.business_id,
                serviceId: session.service_id,
                selectDateTime: session.selected_datetime,
                clientInfo: session.clientInfo as { firstName: string; lastName: string; email: string; phoneNumber: string; },
                status: session.status,
                metaData: session.metadata as any,
                amountDue: session.amount,
                currency: session.currency!,
                expiresAt: session.expires_at,
                confirmedAt: session.confirmed_at,
                paymentIntentId: session.payment_intent_id,
                updatedAt: session.updated_at!
            }
        }))
        return session.id!
    }

    /** Saves a step to the booking in progress, starting a new one if it's gone. */
    const saveToSession = async <T,>(save: (id: string) => Promise<T | null>): Promise<T> => {
        const id = data.bookingSession?.id
        const saved = (id ? await save(id) : null) ?? await save(await startSession())
        if (!saved) throw new Error('Booking session not found')
        return saved
    }

    const handleSessionUpdates = async () => {
        if (activeStep === 0) {
            localStorage.setItem(BOOKING_SELECTION_KEY, JSON.stringify({
                serviceId: data.selectedService,
                styleSelection: data.styleSelection,
                selectedAddons: data.selectedAddons,
            }))
        }
        // A new session when there isn't one, or the client switched away from the service it was made for.
        if (activeStep === 0 && data.selectedService.length > 0 && (!data.bookingSession || data.bookingSession.serviceId !== data.selectedService)) {
            await startSession()
        } else if (activeStep === 1 && Object.values(data.selectedDateTime).length > 0) {
            const updatedSession = await saveToSession(id => updateDateTimeAction(id, `${data.selectedDateTime.start!}`))
            setData((prev) => ({
                ...prev,
                bookingSession: prev.bookingSession ? {
                    ...prev.bookingSession,
                    selectDateTime: updatedSession.selected_datetime
                } : prev.bookingSession
            }))
        } else if (activeStep === 2 && data.clientInfo.firstName.length > 0) {
            const updatedSession = await saveToSession(async id => {
                // A new one doesn't have the time yet.
                if (id !== data.bookingSession?.id && !await updateDateTimeAction(id, `${data.selectedDateTime.start!}`)) return null
                return updateClientInfoAction(id, data.clientInfo)
            })
            setData((prev) => ({
                ...prev,
                bookingSession: prev.bookingSession ? {
                    ...prev.bookingSession,
                    clientInfo: updatedSession.clientInfo as any,
                    status: updatedSession.status,
                    selectDateTime: updatedSession.selected_datetime
                } : prev.bookingSession
            }))
        }
    }

    const handleNext = async () => {
        if (moving) return
        setMoving(true)
        try {
            await handleSessionUpdates()
            setActiveStep((prev) => Math.min(prev + 1, steps.length - 1))
        } catch (err) {
            console.error('Could not save the booking step:', err)
            setError("We couldn't save that step. Check your connection and tap Next again.")
            setOpenErrorDialog(true)
        } finally {
            setMoving(false)
        }
    }

    const handleChangeService = () => {
        localStorage.removeItem(BOOKING_SESSION_KEY)
        localStorage.removeItem(BOOKING_SELECTION_KEY)
        setData((prev) => ({ ...prev, selectedService: '', selectedAddons: [], styleSelection: null, acknowledged: false, bookingSession: null, focusServiceId: '' }))
        setPreSelected(false)
        // Back to the service list (this used to leave the client on Date & Time with no service).
        setActiveStep(0)
        router.replace(sitePath('/book'))
    }

    useEffect(() => {
        if (!advanceAfterSelect || activeStep !== 0) return
        setAdvanceAfterSelect(false)
        if (quoteForBooking(data).quote) handleNext()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [advanceAfterSelect, data.selectedService, data.styleSelection, data.selectedAddons])

    // A service with size/length options can't move on until it's priced,
    // and prep that needs agreement must be confirmed on the contact step.
    const booking = quoteForBooking(data)
    const prepAgreed = !booking.prep?.requireAgreement || data.acknowledged
    const canGoNext =
        (activeStep === 0 && data.selectedService.length > 0 && !!booking.quote) ||
        (activeStep === 1 && Object.values(data.selectedDateTime).filter(Boolean).length > 0) ||
        (activeStep === 2 && data.clientInfo.firstName.length > 0 && data.clientInfo.lastName.length > 0 && data.clientInfo.email.length > 0 && data.clientInfo.phoneNumber.length > 0 && prepAgreed)

    const themeVars = {
        '--t-bg': theme.backgroundColor,
        '--t-card': theme.cardColor,
        '--t-border': theme.borderColor,
        '--t-primary': theme.primaryColor,
        '--t-primary-text': theme.primaryTextColor,
        '--t-text': theme.textColor,
        '--t-muted': theme.mutedColor,
        '--t-accent': (themeData as any)?.secondaryColor ?? theme.accentColor,
        '--t-btn-r': theme.buttonRadius,
        '--t-input-r': theme.inputRadius,
        '--t-card-r': theme.cardRadius,
        '--t-font': `'${theme.fontFamily}', sans-serif`,
    } as React.CSSProperties

    return (
        <div style={{ ...themeVars, backgroundColor: 'var(--t-bg)', minHeight: '100dvh' }}>
            {/* Read Before Booking modal */}
            {rbbOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center px-4"
                    style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}
                >
                    <div
                        className="w-full max-w-md overflow-hidden"
                        style={{
                            backgroundColor: 'var(--t-card)',
                            border: '1px solid var(--t-border)',
                            borderRadius: 'var(--t-card-r)',
                        }}
                    >
                        <div className="p-5" style={{ borderBottom: '1px solid var(--t-border)' }}>
                            <h2 className="text-base font-semibold" style={{ color: 'var(--t-text)', fontFamily: 'var(--t-font)' }}>
                                Please Read Before Booking
                            </h2>
                            <p className="text-sm mt-1" style={{ color: 'var(--t-muted)' }}>
                                Make sure you understand the policies before continuing
                            </p>
                        </div>
                        <div className="p-5 max-h-60 overflow-y-auto">
                            <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--t-text)' }}>
                                {data.booking_policy?.readBeforeBooking}
                            </p>
                            {describeLateFee(parseLateFee(data.booking_policy?.late_fee)) && (
                                <p className="text-sm mt-3" style={{ color: 'var(--t-text)' }}>
                                    {describeLateFee(parseLateFee(data.booking_policy?.late_fee))}
                                </p>
                            )}
                            {terms.refundPolicy && (
                                <div className="mt-3" data-testid="rbb-refund-policy">
                                    <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'var(--t-muted)' }}>Cancellations &amp; refunds</p>
                                    <ul className="flex list-disc flex-col gap-1 pl-4 text-sm" style={{ color: 'var(--t-text)' }}>
                                        {policyLines(terms.refundPolicy, data.booking_policy?.deposit?.enabled ? true : null).map((l, i) => <li key={i}>{l}</li>)}
                                        {terms.refundPolicy.notes.trim() && <li>{terms.refundPolicy.notes.trim()}</li>}
                                    </ul>
                                </div>
                            )}
                        </div>
                        <div className="p-4 flex items-center justify-between gap-3" style={{ borderTop: '1px solid var(--t-border)' }}>
                            <BookingCheckbox
                                id="rbb-accept"
                                checked={rbbAccepted}
                                onChange={setRbbAccepted}
                            >
                                I understand and agree
                            </BookingCheckbox>
                            <button
                                disabled={!rbbAccepted}
                                onClick={() => setRbbOpen(false)}
                                className="text-sm font-medium px-4 py-2 transition-opacity hover:opacity-90 disabled:opacity-40"
                                style={{
                                    backgroundColor: 'var(--t-primary)',
                                    color: 'var(--t-primary-text)',
                                    borderRadius: 'var(--t-btn-r)',
                                    border: 'none',
                                }}
                            >
                                Continue
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Error toast */}
            {openErrorDialog && (
                <div
                    className="fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm"
                    style={{ backgroundColor: 'rgba(252,97,97,0.1)', color: '#DC2626', border: '1px solid rgba(252,97,97,0.2)' }}
                >
                    {error}
                    <button
                        onClick={() => setOpenErrorDialog(false)}
                        className="ml-2 font-medium hover:opacity-70"
                        style={{ color: '#DC2626' }}
                    >
                        ✕
                    </button>
                </div>
            )}

            {/* Top bar */}
            <div
                className="w-full flex items-center px-5 py-4"
                style={{ borderBottom: '1px solid var(--t-border)' }}
            >
                <Link
                    href={siteHost ? businessSitePath(businessName, '', siteHost) : `/business/${businessName}`}
                    className="flex items-center gap-2 text-sm transition-opacity hover:opacity-70"
                    style={{ color: 'var(--t-muted)' }}
                >
                    <ArrowLeftCircleIcon size={18} />
                    Back
                </Link>
            </div>

            {isLoading ? (
                <div className="w-full flex justify-center items-center" style={{ height: 'calc(100dvh - 57px)' }}>
                    <Loader2 size={28} className="animate-spin" style={{ color: 'var(--t-primary)' }} />
                </div>
            ) : (
                <div className="flex flex-col items-center px-4 py-6">
                    <div className="w-full max-w-3xl">
                        {bookingLimitReached ? (
                            <BookingFullMessage businessData={businessData} />
                        ) : (
                            <>
                                {referralOffer && (
                                    <div
                                        className="mb-5 flex items-start gap-3 px-4 py-3 text-sm"
                                        style={{ backgroundColor: 'var(--t-card)', border: '1px solid var(--t-border)', borderRadius: 'var(--t-card-r)', color: 'var(--t-text)' }}
                                    >
                                        <span aria-hidden className="text-lg leading-none">🎁</span>
                                        <p>
                                            <strong>{referralOffer.referrerFirstName} sent you here.</strong>{' '}
                                            {referralOffer.friendReward
                                                ? <>New clients get <strong>{referralOffer.friendReward}</strong> their first visit, taken off when you book.</>
                                                : <>Thanks for booking with a friend&apos;s link.</>}
                                        </p>
                                    </div>
                                )}
                                <BookingStepper steps={steps} activeStep={activeStep} variant={stepStyle} />
                                {preSelected && activeStep >= 1 && (
                                    <PreSelectionBar onChangeService={handleChangeService} />
                                )}
                                <div key={activeStep} className={`mb-6 ${STEP_ENTER_CLASS[stepStyle]}`}>{renderActiveStep()}</div>

                                {/* Nav buttons: Back on the left, Next/Book flush with the right edge of the step above. */}
                                <div className={`flex items-center justify-between gap-3 ${steps[activeStep] === 'Contact' ? 'w-full md:w-2/3 md:mx-auto' : ''}`}>
                                    <button
                                        disabled={activeStep === 0}
                                        onClick={() => setActiveStep(activeStep - 1)}
                                        className="text-sm font-medium px-5 py-2.5 transition-opacity hover:opacity-80 disabled:opacity-40"
                                        style={{
                                            border: '1px solid var(--t-border)',
                                            borderRadius: 'var(--t-btn-r)',
                                            color: 'var(--t-text)',
                                            backgroundColor: 'var(--t-card)',
                                        }}
                                    >
                                        Back
                                    </button>

                                    {activeStep < steps.length - 1 ? (
                                        <button
                                            disabled={!canGoNext || moving}
                                            onClick={handleNext}
                                            className="flex items-center gap-2 text-sm font-medium px-5 py-2.5 transition-opacity hover:opacity-90 disabled:opacity-40"
                                            style={{
                                                backgroundColor: 'var(--t-primary)',
                                                color: 'var(--t-primary-text)',
                                                borderRadius: 'var(--t-btn-r)',
                                                border: 'none',
                                            }}
                                        >
                                            {moving && <Loader2 size={14} className="animate-spin" />}
                                            Next
                                        </button>
                                    ) : !data.booking_policy?.deposit?.enabled ? (
                                        <button
                                            disabled={!terms.ready || submitting}
                                            onClick={async () => {
                                                setSubmitting(true)
                                                try {
                                                    const res = await handleSubmit()
                                                    if (res) router.push(sitePath(res.requested ? '/book/complete?request=1' : '/book/complete'))
                                                } catch (err: any) {
                                                    if (err?.message?.includes('BOOKING_LIMIT_REACHED')) {
                                                        setBookingLimitReached(true)
                                                    } else {
                                                        setError("Something went wrong. Please try again.")
                                                        setOpenErrorDialog(true)
                                                    }
                                                } finally {
                                                    setSubmitting(false)
                                                }
                                            }}
                                            className="flex items-center gap-2 text-sm font-medium px-5 py-2.5 transition-opacity hover:opacity-90 disabled:opacity-40"
                                            style={{
                                                backgroundColor: 'var(--t-primary)',
                                                color: 'var(--t-primary-text)',
                                                borderRadius: 'var(--t-btn-r)',
                                                border: 'none',
                                            }}
                                        >
                                            {submitting && <Loader2 size={14} className="animate-spin" />}
                                            {approval ? 'Request Appointment' : 'Book Appointment'}
                                        </button>
                                    ) : null}
                                </div>
                                {approval && activeStep === steps.length - 1 && (
                                    <p className={`text-xs mt-3 text-right ${steps[activeStep] === 'Contact' ? 'w-full md:w-2/3 md:mx-auto' : ''}`} style={{ color: 'var(--t-muted)' }} data-testid="approval-note">
                                        {businessData.name} reviews each booking. Your time is held for up to 24 hours while they decide, and you’ll get an email either way.
                                    </p>
                                )}
                                {/* The bot check sits under the buttons: as a third item in the row it
                                    pushed Next/Book away from the right edge. */}
                                {!data.booking_policy?.deposit?.enabled && <div className={`flex justify-end mt-3 ${steps[activeStep] === 'Contact' ? 'w-full md:w-2/3 md:mx-auto' : ''}`}>{turnstile}</div>}
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
