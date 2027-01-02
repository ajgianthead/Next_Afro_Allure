'use client'

import { useEffect, useState } from 'react'
import { BookingResult } from '@/features/automatedBooking/components/BookingResult'
import { clearBookingProgress } from '@/features/automatedBooking/hooks/useBookingQuote'
import type { BookingTheme } from '@/features/automatedBooking/types/theme'
import { businessSitePath } from '@/lib/businessHost'

type Outcome = { tone: 'success' | 'pending' | 'error'; title: string; body: string }

/**
 * Where clients land after booking on a stylist's site. Deposit payments that
 * needed a redirect (3D Secure, wallets) come back with Stripe's
 * ?redirect_status; the rest arrive by router.push once the payment cleared.
 */
export function BookCompleteClient({ urlName, businessName, themeData }: {
    urlName: string
    businessName: string
    themeData: BookingTheme | null
}) {
    // Resolved after mount: links stay on the host the client is on
    // (kayla.afroallure.co or the app domain).
    const [state, setState] = useState<{ outcome: Outcome; home: string; book: string } | null>(null)

    useEffect(() => {
        // The finished booking must not be picked up by the next one made in this browser.
        clearBookingProgress()
        const search = new URLSearchParams(window.location.search)
        const status = search.get('redirect_status')
        const paid = search.get('deposit') === '1' || search.has('payment_intent')
        const outcome: Outcome =
            status === 'failed'
                ? { tone: 'error', title: 'Payment didn’t go through', body: 'Your deposit wasn’t charged. Please try booking again with another payment method.' }
                : status === 'processing'
                    ? { tone: 'pending', title: 'Payment processing', body: 'Your deposit is on its way. You’ll get a confirmation email once it clears.' }
                    : search.has('request')
                        ? { tone: 'pending', title: 'Request sent', body: `${businessName} will accept or decline your booking within 24 hours. Your time is held until then, and you’ll get an email either way.` }
                    : {
                        tone: 'success',
                        title: 'You’re booked!',
                        body: paid
                            ? 'Your deposit is paid and your appointment is locked in. A confirmation is on its way to your email.'
                            : 'Your appointment is booked. A confirmation is on its way to your email.',
                    }
        const host = window.location.host
        setState({ outcome, home: businessSitePath(urlName, '/', host), book: businessSitePath(urlName, '/book', host) })
    }, [urlName, businessName])

    if (!state) return <BookingResult tone="loading" themeData={themeData} />

    return (
        <BookingResult
            {...state.outcome}
            themeData={themeData}
            businessName={businessName}
            homeHref={state.home}
            action={state.outcome.tone === 'error' ? { label: 'Try again', onClick: () => window.location.assign(state.book) } : undefined}
        />
    )
}
