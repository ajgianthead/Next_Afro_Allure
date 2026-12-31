'use client'

import { useMemo } from 'react'
import { DateTime } from 'luxon'
import { describeSelectedOptions, gridKey, parsePrep, parseStyleOptions, quoteBooking, QuoteError, startingPrice, type Quote } from '@/features/services/pricing'
import { bookingPrice, type BookingPrice } from '@/features/deals/bookingPrice'
import type { BookingData } from '../context/BookingDataContext'
import { useBooking } from './useBookingData'

/**
 * Live price and duration for the client's current choices — the same
 * calculation the server charges. Display only; the server re-prices.
 */
export function quoteForBooking(data: Pick<BookingData, 'services' | 'selectedService' | 'selectedAddons' | 'styleSelection'>) {
    const service = data.services.find(s => s.id === data.selectedService) ?? null
    if (!service) return { service: null, quote: null as Quote | null, error: null as string | null, hasOptions: false, prep: null }
    const addons = ((service.addons as any[]) ?? [])
        .filter(a => a && data.selectedAddons.includes(a.id))
        .map(a => ({ id: a.id, name: a.name, price: Number(a.price ?? 0) }))
    const hasOptions = !!parseStyleOptions(service.style_options)
    const prep = parsePrep(service.prep)
    try {
        return { service, quote: quoteBooking(service, data.styleSelection, addons), error: null, hasOptions, prep }
    } catch (err) {
        return { service, quote: null, error: err instanceof QuoteError ? err.message : 'This service can’t be priced right now.', hasOptions, prep }
    }
}

const money = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`

/**
 * Price and choices for the selected service, as shown in the booking flow:
 * "$195" once it's priced (size/length price, hair and add-ons, from cents),
 * "from $160" while a size or length still has to be picked.
 */
export function selectedServiceText(data: Pick<BookingData, 'services' | 'selectedService' | 'selectedAddons' | 'styleSelection'>): { price: string; options: string } | null {
    const { service, quote } = quoteForBooking(data)
    if (!service) return null
    if (!quote) return { price: `from ${money(startingPrice(service))}`, options: '' }
    return { price: money(quote.totalCents), options: describeSelectedOptions(quote.selectedOptions) }
}

export function useBookingQuote() {
    const { data }: { data: BookingData } = useBooking()
    return useMemo(
        () => quoteForBooking(data),
        [data.services, data.selectedService, data.selectedAddons, data.styleSelection]
    )
}

/** Choices kept across page reloads alongside the booking session id. */
export const BOOKING_SELECTION_KEY = 'bookingSelection'
/** The in-progress booking session, so a reload picks up where the client left off. */
export const BOOKING_SESSION_KEY = 'bookingSessionId'

/**
 * Forget the in-progress booking in this browser. Called once a booking is
 * made: otherwise the next person to book on the same phone or computer (a
 * friend opening a referral link, the business testing its own page) was
 * dropped into the previous booking, with its time slot and, past the
 * Contact step, the previous person's name, email and phone.
 */
export function clearBookingProgress() {
    try {
        localStorage.removeItem(BOOKING_SESSION_KEY)
        localStorage.removeItem(BOOKING_SELECTION_KEY)
    } catch { /* storage blocked: nothing was kept */ }
}

/** A saved session is only picked back up if it's this business's and still in progress. */
export function canResumeBookingSession(session: { businessId?: string | null; status?: string | null; expiresAt?: string | null } | null | undefined, businessId: string, now = Date.now()): boolean {
    if (!session || session.businessId !== businessId) return false
    if (!['initiated', 'date_selected', 'details_completed'].includes(session.status ?? '')) return false
    if (session.expiresAt && new Date(session.expiresAt).getTime() <= now) return false
    return true
}

/**
 * Deals and the processing fee on the current choices (src/features/deals):
 * the same calculation the server books with. Null until priced. A promo
 * code the client checked counts; new-client deals are confirmed at booking.
 */
export function priceForBooking(data: Pick<BookingData, 'services' | 'selectedService' | 'selectedAddons' | 'styleSelection' | 'pricing' | 'codeDeal' | 'selectedDateTime' | 'booking_policy' | 'rewardCode'>): BookingPrice | null {
    const { service, quote } = quoteForBooking(data)
    if (!service || !quote) return null
    const p = data.pricing
    const start = data.selectedDateTime?.start ? DateTime.fromISO(data.selectedDateTime.start).setZone(p?.zone ?? 'local') : null
    const deals = [...(p?.deals ?? []), ...(data.codeDeal ? [data.codeDeal] : [])]
    return bookingPrice({
        styleCents: quote.styleCents,
        totalCents: quote.totalCents,
        serviceId: service.id,
        categoryId: (service as any).category_id ?? null,
        optionKey: quote.selectedOptions ? gridKey(quote.selectedOptions.size?.id, quote.selectedOptions.length?.id) : null,
        start,
        today: p?.today ?? DateTime.now().toISODate()!,
        growth: !!p?.growth,
        deals,
        fee: p?.fee ?? null,
        tier: p?.tier ?? 'FREE',
        deposit: data.booking_policy?.deposit as any,
    }, { code: data.codeDeal ? data.rewardCode : null })
}

export function useBookingPrice() {
    const { data }: { data: BookingData } = useBooking()
    return useMemo(
        () => priceForBooking(data),
        [data.services, data.selectedService, data.selectedAddons, data.styleSelection, data.pricing, data.codeDeal, data.selectedDateTime, data.booking_policy, data.rewardCode]
    )
}
