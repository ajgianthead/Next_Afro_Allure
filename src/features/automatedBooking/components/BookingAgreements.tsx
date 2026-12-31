'use client'

// The agreements a client ticks before booking (both the deposit and the
// no-deposit paths), and the card field used when the policy has a no-show or
// late cancellation fee but no deposit. The server rebuilds the same items
// from the database and keeps a record of what was accepted.

import { Dispatch, SetStateAction, useMemo, useState } from 'react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe, type Stripe } from '@stripe/stripe-js'
import { Check, ChevronDown, CreditCard, Loader2 } from 'lucide-react'
import { bookingTerms, missingAgreement, type AgreementItem } from '@/features/agreements/agreements'
import { calculateDeposit } from '@/features/services/pricing'
import { createCardSetupAction } from '@/features/noShowFees/server/cardSetup'
import type { BookingData } from '../context/BookingDataContext'
import { useBooking } from '../hooks/useBookingData'
import { useBookingPrice, useBookingQuote } from '../hooks/useBookingQuote'

/** The agreements for this booking, and whether the client can book yet. */
export function useBookingTerms() {
    const { data }: { data: BookingData } = useBooking()
    const { quote, service } = useBookingQuote()
    const price = useBookingPrice()
    const totalCents = quote?.totalCents ?? service?.price ?? 0
    const depositOn = !!data.booking_policy?.deposit?.enabled
    // After the deal anyone gets, the same as the server (src/features/deals/bookingPrice.ts).
    const depositCents = depositOn ? (price ? price.depositCents : calculateDeposit(data.booking_policy.deposit as any, totalCents)) : 0
    const terms = useMemo(() => bookingTerms({
        refund_policy: data.booking_policy?.refundPolicy,
        agreements: data.booking_policy?.agreements,
        no_show_fee: data.booking_policy?.noShowFee,
    }, {
        businessName: data.business_name ?? '',
        totalCents,
        depositCents: depositCents >= 50 ? depositCents : null,
        stripeReady: data.stripe_ready,
    }), [data.booking_policy, data.business_name, data.stripe_ready, totalCents, depositCents])
    const missing = missingAgreement(terms.items, data.agreements ?? [])
    // Without a deposit, a card for fees is saved on its own before booking.
    const needsCard = terms.cardSaved && !(depositCents >= 50)
    const ready = !missing && (!needsCard || !!data.setupIntentId)
    return { ...terms, missing, needsCard, ready }
}

function Box({ checked }: { checked: boolean }) {
    return (
        <span
            aria-hidden
            className="mt-0.5 flex shrink-0 items-center justify-center rounded-md transition-colors"
            style={{
                width: 18, height: 18,
                border: checked ? 'none' : '1.5px solid var(--t-primary)',
                backgroundColor: checked ? 'var(--t-primary)' : 'transparent',
            }}
        >
            {checked && <Check size={11} color="var(--t-primary-text)" strokeWidth={3} />}
        </span>
    )
}

function ItemLabel({ item }: { item: AgreementItem }) {
    const link = 'font-semibold hover:opacity-70'
    if (item.key === 'terms') {
        return (
            <>
                I agree to AfroAllure&apos;s{' '}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className={link} style={{ color: 'var(--t-primary)' }} onClick={e => e.stopPropagation()}>Terms &amp; Conditions</a>
                {' '}and{' '}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className={link} style={{ color: 'var(--t-primary)' }} onClick={e => e.stopPropagation()}>Privacy Policy</a>.
            </>
        )
    }
    return <>{item.label}</>
}

export function BookingAgreements({ onReadPolicies }: { onReadPolicies?: () => void }) {
    const { data, setData }: { data: BookingData; setData: Dispatch<SetStateAction<BookingData>> } = useBooking()
    const { items } = useBookingTerms()
    const [open, setOpen] = useState<string | null>(null)
    const accepted = data.agreements ?? []
    const toggle = (key: string) => setData(prev => {
        const has = (prev.agreements ?? []).includes(key)
        return { ...prev, agreements: has ? prev.agreements.filter(k => k !== key) : [...(prev.agreements ?? []), key] }
    })

    return (
        <div className="flex flex-col gap-3" data-testid="booking-agreements">
            {items.map(item => {
                const checked = accepted.includes(item.key)
                return (
                    <div key={item.key} className="flex flex-col gap-1.5">
                        <div className="flex items-start gap-3">
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                aria-required={item.required}
                                data-agreement={item.key}
                                onClick={() => toggle(item.key)}
                                className="flex flex-1 items-start gap-3 text-left"
                            >
                                <Box checked={checked} />
                                <span className="text-xs leading-relaxed" style={{ color: item.key === 'card' ? 'var(--t-text)' : 'var(--t-muted)' }}>
                                    <ItemLabel item={item} />
                                </span>
                            </button>
                        </div>
                        {(item.details?.length || (item.key === 'policy' && onReadPolicies)) && (
                            <div className="ml-[30px]">
                                {item.details?.length ? (
                                    <button type="button" onClick={() => setOpen(open === item.key ? null : item.key)}
                                        className="flex items-center gap-1 text-xs font-semibold hover:opacity-70" style={{ color: 'var(--t-primary)', fontSize: 12 }}>
                                        {open === item.key ? 'Hide' : 'Read'} {item.key === 'waiver' ? 'the waiver' : 'the policy'}
                                        <ChevronDown size={12} style={{ transform: open === item.key ? 'rotate(180deg)' : undefined }} />
                                    </button>
                                ) : (
                                    <button type="button" onClick={onReadPolicies} className="text-xs font-semibold hover:opacity-70" style={{ color: 'var(--t-primary)' }}>
                                        Read before booking
                                    </button>
                                )}
                                {open === item.key && item.details && (
                                    <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs leading-relaxed" style={{ color: 'var(--t-text)' }}>
                                        {item.details.map((d, i) => <li key={i}>{d}</li>)}
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}

/** Saves a card for fees when there's no deposit (nothing is charged now). */
export function CardOnFileField() {
    const { data, setData }: { data: BookingData; setData: Dispatch<SetStateAction<BookingData>> } = useBooking()
    const [setup, setSetup] = useState<{ clientSecret: string; stripe: Promise<Stripe | null> } | null>(null)
    const [starting, setStarting] = useState(false)
    const [error, setError] = useState('')

    if (data.setupIntentId) {
        return (
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--t-text)' }} data-testid="card-saved">
                <Check size={14} style={{ color: 'var(--t-primary)' }} />
                Card saved. Nothing has been charged.
                <button type="button" className="ml-auto font-semibold hover:opacity-70" style={{ color: 'var(--t-primary)' }}
                    onClick={() => { setSetup(null); setData(prev => ({ ...prev, setupIntentId: '' })) }}>Change</button>
            </div>
        )
    }

    const start = async () => {
        setError('')
        setStarting(true)
        const res = await createCardSetupAction({
            businessId: data.business_id,
            email: data.clientInfo.email,
            name: `${data.clientInfo.firstName} ${data.clientInfo.lastName}`.trim(),
        }).catch(() => ({ ok: false as const, error: 'We couldn’t start saving your card. Please try again.' }))
        setStarting(false)
        if (!res.ok) return setError(res.error)
        setSetup({ clientSecret: res.clientSecret, stripe: loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, { stripeAccount: data.stripe_id }) })
    }

    return (
        <div className="flex flex-col gap-2 rounded-lg p-3" style={{ border: '1px solid var(--t-border)' }} data-testid="card-on-file">
            <p className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--t-text)' }}>
                <CreditCard size={14} /> Save a card to hold your booking
            </p>
            <p className="text-xs" style={{ color: 'var(--t-muted)' }}>
                Nothing is charged now. It&apos;s stored securely by Stripe and only charged for the fees above.
            </p>
            {!setup ? (
                <button type="button" onClick={start} disabled={starting || !data.clientInfo.email}
                    className="flex items-center justify-center gap-2 self-start px-4 py-2 text-xs font-medium disabled:opacity-40"
                    style={{ backgroundColor: 'var(--t-primary)', color: 'var(--t-primary-text)', borderRadius: 'var(--t-btn-r)' }}>
                    {starting && <Loader2 size={12} className="animate-spin" />}
                    Add card
                </button>
            ) : (
                <Elements stripe={setup.stripe} options={{ clientSecret: setup.clientSecret }}>
                    <SaveCardForm onSaved={id => setData(prev => ({ ...prev, setupIntentId: id }))} onError={setError} />
                </Elements>
            )}
            {error && <p className="text-xs" role="alert" style={{ color: '#C83737' }}>{error}</p>}
        </div>
    )
}

function SaveCardForm({ onSaved, onError }: { onSaved: (setupIntentId: string) => void; onError: (m: string) => void }) {
    const stripe = useStripe()
    const elements = useElements()
    const [saving, setSaving] = useState(false)
    const save = async () => {
        if (!stripe || !elements || saving) return
        setSaving(true)
        onError('')
        const { error, setupIntent } = await stripe.confirmSetup({
            elements,
            redirect: 'if_required',
            confirmParams: { return_url: window.location.href },
        })
        setSaving(false)
        if (error) return onError(error.message ?? 'Your card couldn’t be saved.')
        if (setupIntent?.status === 'succeeded') onSaved(setupIntent.id)
        else onError('Your card couldn’t be saved. Please try another card.')
    }
    return (
        <div className="flex flex-col gap-3">
            <PaymentElement />
            <button type="button" onClick={save} disabled={!stripe || saving}
                className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium disabled:opacity-40"
                style={{ backgroundColor: 'var(--t-primary)', color: 'var(--t-primary-text)', borderRadius: 'var(--t-btn-r)' }}>
                {saving && <Loader2 size={12} className="animate-spin" />}
                Save card
            </button>
        </div>
    )
}
