'use client'

import { useEffect, useState } from "react"
import { loadStripe } from "@stripe/stripe-js"
import { useParams } from "next/navigation"
import { BookingResult } from "@/features/automatedBooking/components/BookingResult"
import type { BookingTheme } from "@/features/automatedBooking/types/theme"

type Outcome = 'checking' | 'succeeded' | 'processing' | 'failed' | 'error'

const COPY: Record<Exclude<Outcome, 'checking'>, { title: string; body: string }> = {
    succeeded: { title: 'Payment received', body: "Thank you! Your appointment is all set. You'll get a receipt by email shortly." },
    processing: { title: 'Payment processing', body: "Your payment is on its way. We'll email your receipt once it clears." },
    failed: { title: 'Payment didn’t go through', body: 'Please go back and try another payment method.' },
    error: { title: 'We couldn’t check your payment', body: 'If you were charged you’ll get a receipt by email. Otherwise, please try again.' },
}

const TONE = { succeeded: 'success', processing: 'pending', failed: 'error', error: 'error' } as const

/** Where Stripe returns clients after paying a deposit or a balance. */
export default function CompleteClient({ businessName, themeData, homeHref }: {
    businessName: string
    themeData: BookingTheme | null
    homeHref: string | null
}) {
    const params = useParams()
    const [outcome, setOutcome] = useState<Outcome>('checking')

    const stripeID = Array.isArray(params.stripeID) ? params.stripeID[0] : params.stripeID

    useEffect(() => {
        const checkPayment = async () => {
            const clientSecret = new URLSearchParams(window.location.search).get("payment_intent_client_secret")
            if (!clientSecret) { setOutcome('error'); return }
            const stripe = await loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, { stripeAccount: stripeID })
            if (!stripe) { setOutcome('error'); return }
            const { paymentIntent } = await stripe.retrievePaymentIntent(clientSecret)
            switch (paymentIntent?.status) {
                case "succeeded": setOutcome('succeeded'); break
                case "processing": setOutcome('processing'); break
                case "requires_payment_method": setOutcome('failed'); break
                default: setOutcome('error')
            }
        }
        checkPayment().catch(() => setOutcome('error'))
    }, [stripeID])

    if (outcome === 'checking') return <BookingResult tone="loading" themeData={themeData} />

    return (
        <BookingResult
            tone={TONE[outcome]}
            {...COPY[outcome]}
            themeData={themeData}
            businessName={businessName}
            homeHref={homeHref}
            action={outcome === 'failed' ? { label: 'Try again', onClick: () => window.history.back() } : undefined}
        />
    )
}
