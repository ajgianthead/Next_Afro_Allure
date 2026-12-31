'use client'

import { dealAmountText, dealConditionsText } from '@/features/deals/deals'
import { useBookingPrice } from '../hooks/useBookingQuote'
import { useBooking } from '../hooks/useBookingData'
import type { BookingData } from '../context/BookingDataContext'

const money = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`

/**
 * Price, deal, processing fee and total for the client's choices, shown
 * before they book (the same numbers the server books with). Renders nothing
 * for a plain price with no deal or fee unless `always`.
 */
export function PriceSummary({ always = false }: { always?: boolean }) {
    const { data }: { data: BookingData } = useBooking()
    const price = useBookingPrice()
    if (!price) return null
    const hasExtras = price.dealCents > 0 || price.feeCents > 0
    const newClientDeal = (data.pricing?.deals ?? []).some(d => d.newClientsOnly)
    if (!hasExtras && !always && !newClientDeal) return null
    const row = (label: React.ReactNode, value: string, color = 'var(--t-text)') => (
        <div className="flex items-center justify-between gap-3 text-sm" style={{ color }}>
            <span className="min-w-0">{label}</span>
            <span className="shrink-0">{value}</span>
        </div>
    )
    return (
        <div className="flex flex-col gap-1.5" data-testid="price-summary">
            {hasExtras && row('Price', money(price.listCents), 'var(--t-muted)')}
            {price.deal && price.dealCents > 0 && row(
                <span>Deal: {price.deal.name} <span style={{ color: 'var(--t-muted)' }}>({dealAmountText(price.deal)}{dealConditionsText(price.deal) ? ` · ${dealConditionsText(price.deal)}` : ''})</span></span>,
                `−${money(price.dealCents)}`, '#15803D',
            )}
            {price.feeCents > 0 && row('Processing fee', money(price.feeCents), 'var(--t-muted)')}
            {row(<strong>Total</strong>, money(price.totalCents))}
            {!price.deal && newClientDeal && (
                <p className="text-xs" style={{ color: 'var(--t-muted)' }}>New-client deals come off at booking if this is your first visit.</p>
            )}
            {price.feeCents > 0 && (
                <p className="text-xs" style={{ color: 'var(--t-muted)' }}>
                    {data.business_name} adds a processing fee to every booking, however you pay. It&apos;s part of your balance.
                </p>
            )}
        </div>
    )
}
