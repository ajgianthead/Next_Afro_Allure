'use client'

import React, { createContext, useCallback, useEffect, useRef, useState } from 'react'
import { Joyride, EVENTS, STATUS, ACTIONS } from 'react-joyride'
import type { Step, EventData } from 'react-joyride'
import { ensureTimezoneAction, markTourComplete } from './actions'
import { WelcomeSetupModal } from '@/features/welcomeSetup/components/WelcomeSetupModal'
import { TermsDialog } from '@/features/updates/components/TermsDialog'
import { WhatsNewDialog } from '@/features/updates/components/WhatsNewDialog'
import type { Release } from '@/features/updates/releases'
import { markUpdateSeenAction } from '@/features/updates/server/actions'
import { LiveSiteDialog } from '@/features/freeSite/components/LiveSiteDialog'
import { browserTimezone } from '@/lib/timezone'
import { TOUR_STEPS } from './tourSteps'
import { TourTooltip } from './TourTooltip'
import { toast } from 'sonner'

// Extracts the data-tour key from a Joyride target selector
// e.g. '[data-tour="appointments-list"]' → 'appointments-list'
function extractTourKey(target: string | HTMLElement | undefined): string {
    if (!target || typeof target !== 'string') return ''
    const match = target.match(/data-tour="([^"]+)"/)
    return match?.[1] ?? ''
}

interface TourContextValue {
    toursCompleted: Record<string, boolean>
    isOnboarded: boolean
    businessId: string
    startTour: (name: string) => void
    endTour: (name: string, skipped?: boolean) => void
    isTourComplete: (name: string) => boolean
    // Register a setup function to run before (or when retrying) a step.
    // key = the data-tour attribute value of the step's target element.
    // The fn may return a Promise — TourProvider waits for it before resuming.
    registerStepSetup: (key: string, fn: () => Promise<void> | void) => void
    unregisterStepSetup: (key: string) => void
    /** Opens "What's new" again (Help & Tours). Null when there's no update to show. */
    openWhatsNew: (() => void) | null
}

export const TourContext = createContext<TourContextValue>({
    toursCompleted: {},
    isOnboarded: false,
    businessId: '',
    startTour: () => {},
    endTour: () => {},
    isTourComplete: () => false,
    registerStepSetup: () => {},
    unregisterStepSetup: () => {},
    openWhatsNew: null,
})

interface TourProviderProps {
    children: React.ReactNode
    toursCompleted: Record<string, boolean>
    businessId: string
    isOnboarded: boolean
    hasTimezone?: boolean
    /** Signed up at /free-booking and the site isn't live yet: it goes live first, then the welcome setup. */
    freeSitePending?: boolean
    /** Updated terms they haven't agreed to yet: nothing else opens until they do. */
    needsTerms?: boolean
    /** The newest product update. */
    release?: Release | null
    /** They haven't been shown it yet. */
    unseenRelease?: boolean
}

export function TourProvider({ children, toursCompleted: initial, businessId, isOnboarded, hasTimezone = true, freeSitePending = false, needsTerms = false, release: newest = null, unseenRelease = false }: TourProviderProps) {
    const [showLiveSite, setShowLiveSite] = useState(freeSitePending)
    const [toursCompleted, setToursCompleted] = useState<Record<string, boolean>>(initial)
    // New businesses go through the welcome setup (location, hours,
    // services, policies, first appointment) before any product tour. Businesses that already went through the
    // dashboard tour are never shown it.
    const [showWelcome, setShowWelcome] = useState(
        isOnboarded && !initial?.welcome && !initial?.dashboard
    )
    // One window at a time: terms, then the site going live, the welcome setup, or what's new.
    const [showTerms, setShowTerms] = useState(needsTerms)
    // Kept as it was when the page opened, so the window never changes while it's being read.
    const [release] = useState(newest)
    const [showNews, setShowNews] = useState(unseenRelease && !showWelcome && !freeSitePending)
    // Tours wait while any of them is open.
    const holdToursRef = useRef(showWelcome || needsTerms || showNews)
    const pendingTourRef = useRef<string | null>(null)

    // Save the business's timezone once so emails/reminders show local times.
    useEffect(() => {
        if (!hasTimezone) ensureTimezoneAction(browserTimezone()).catch(() => {})
    }, [hasTimezone])
    const [run, setRun] = useState(false)
    const [steps, setSteps] = useState<Step[]>([])
    const [stepIndex, setStepIndex] = useState(0)

    // Refs: avoid stale closures in event callbacks
    const activeTourRef = useRef<string | null>(null)
    const stepsRef = useRef<Step[]>([])
    const setupRegistry = useRef<Map<string, () => Promise<void> | void>>(new Map())

    const isTourComplete = useCallback((name: string) => {
        return !!(toursCompleted?.[name])
    }, [toursCompleted])

    const registerStepSetup = useCallback((key: string, fn: () => Promise<void> | void) => {
        setupRegistry.current.set(key, fn)
    }, [])

    const unregisterStepSetup = useCallback((key: string) => {
        setupRegistry.current.delete(key)
    }, [])

    const startTour = useCallback((name: string) => {
        const tourSteps = TOUR_STEPS[name]
        if (!tourSteps || tourSteps.length === 0) return
        // Page tours fire on mount; hold them until the windows above are done.
        if (holdToursRef.current) {
            pendingTourRef.current = name
            return
        }
        setRun(false)
        setTimeout(() => {
            activeTourRef.current = name
            stepsRef.current = tourSteps
            setSteps(tourSteps)
            setStepIndex(0)
            setRun(true)
        }, 50)
    }, [])

    const releaseTours = () => {
        holdToursRef.current = false
        const pending = pendingTourRef.current
        pendingTourRef.current = null
        if (pending) setTimeout(() => startTour(pending), 400)
    }

    // Shown once: saved as soon as it's on screen.
    const newsOpen = showNews && !showTerms
    useEffect(() => {
        if (newsOpen && unseenRelease && release) markUpdateSeenAction(release.id).catch(() => {})
    }, [newsOpen, unseenRelease, release])
    const openWhatsNew = useCallback(() => setShowNews(true), [])

    const endTour = useCallback((name: string, skipped = false) => {
        setRun(false)
        setStepIndex(0)
        activeTourRef.current = null
        setToursCompleted(prev => ({ ...prev, [name]: true }))
        markTourComplete(businessId, name).catch(() => {})
        if (!skipped && name === 'dashboard') {
            const allOthers = Object.keys(TOUR_STEPS).filter(k => k !== 'dashboard')
            const noneComplete = allOthers.every(k => !toursCompleted[k])
            if (noneComplete) {
                toast('Dashboard tour complete. Explore the rest from Help anytime.', {
                    duration: 4000,
                    position: 'bottom-right',
                })
            }
        }
    }, [businessId, toursCompleted])

    // Pause Joyride, run the setup fn, then resume after the DOM has settled.
    const runSetupAndResume = useCallback((fn: () => Promise<void> | void, nextIndex?: number) => {
        setRun(false)
        if (nextIndex !== undefined) setStepIndex(nextIndex)
        Promise.resolve(fn()).then(() => {
            // Two frames + 400ms lets React re-render and animations complete
            setTimeout(() => setRun(true), 400)
        })
    }, [])

    const handleEvent = useCallback((data: EventData) => {
        const { action, index, status, type } = data
        const active = activeTourRef.current
        if (!active) return

        // Terminal states
        if (status === STATUS.FINISHED) {
            endTour(active, false)
            return
        }
        if (status === STATUS.SKIPPED) {
            endTour(active, true)
            return
        }

        // Target element not found in DOM — the step requires a modal/panel to be open first.
        if (type === EVENTS.TARGET_NOT_FOUND) {
            const key = extractTourKey(data.step?.target as string)
            const setupFn = key ? setupRegistry.current.get(key) : undefined

            if (setupFn) {
                // Setup fn registered: pause → open required UI → resume at same step so Joyride retries
                runSetupAndResume(setupFn)
            } else {
                // No setup fn: skip this step entirely
                setStepIndex(prev => prev + 1)
            }
            return
        }

        if (type === EVENTS.STEP_AFTER) {
            if (action === ACTIONS.NEXT || action === ACTIONS.START) {
                const nextIndex = index + 1
                const nextStep = stepsRef.current[nextIndex]

                if (nextStep) {
                    const key = extractTourKey(nextStep.target as string)
                    const setupFn = key ? setupRegistry.current.get(key) : undefined

                    if (setupFn) {
                        // Proactively run setup before showing the next step —
                        // handles collapsed sections, inactive tabs, etc. even when
                        // the target wrapper is technically in the DOM.
                        runSetupAndResume(setupFn, nextIndex)
                        return
                    }
                }

                setStepIndex(nextIndex)

            } else if (action === ACTIONS.PREV) {
                setStepIndex(prev => Math.max(0, prev - 1))

            } else if (action === ACTIONS.CLOSE || action === ACTIONS.SKIP) {
                endTour(active, true)
            }
        }
    }, [endTour, runSetupAndResume])

    return (
        <TourContext.Provider value={{
            toursCompleted,
            isOnboarded,
            businessId,
            startTour,
            endTour,
            isTourComplete,
            registerStepSetup,
            unregisterStepSetup,
            openWhatsNew: release ? openWhatsNew : null,
        }}>
            {children}
            <TermsDialog open={showTerms} onAgreed={() => { setShowTerms(false); if (!showWelcome && !showNews) releaseTours() }} />
            {release && <WhatsNewDialog release={release} open={newsOpen} onClose={() => { setShowNews(false); releaseTours() }} />}
            <LiveSiteDialog open={showLiveSite && !showTerms} onClose={() => setShowLiveSite(false)} />
            <WelcomeSetupModal
                open={showWelcome && !showLiveSite && !showTerms}
                onComplete={() => {
                    setShowWelcome(false)
                    setToursCompleted(prev => ({ ...prev, welcome: true }))
                    releaseTours()
                }}
            />
            <Joyride
                run={run}
                steps={steps}
                stepIndex={stepIndex}
                continuous={true}
                tooltipComponent={TourTooltip}
                scrollToFirstStep={true}
                onEvent={handleEvent}
                options={{
                    overlayColor: 'rgba(15,14,14,0.5)',
                    zIndex: 10000,
                    spotlightPadding: 6,
                    skipBeacon: true,
                    primaryColor: '#FC6161',
                    scrollOffset: 80,
                }}
            />
        </TourContext.Provider>
    )
}
