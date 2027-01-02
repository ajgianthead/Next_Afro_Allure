'use client'

import { BookingData } from "@/features/automatedBooking/context/BookingDataContext";
import { ServiceType } from "@/lib/service/Service";
import Image from "next/image";
import { Check, X } from "lucide-react";
import { Dispatch, SetStateAction, useEffect, useMemo, useState } from "react";
import { useBooking } from "../hooks/useBookingData";
import { StylePicker } from "./StylePicker";
import { gridKey, parseStyleOptions, quoteBooking, QuoteError, startingPrice, type StyleSelection } from "@/features/services/pricing";
import { bestDeal, listingBadge, listingDeal } from "@/features/deals/deals";
import { shownCents } from "@/features/deals/processingFee";

const money = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`
const duration = (minutes: number) => {
    const h = Math.floor(minutes / 60), m = minutes % 60
    return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`
}


/** `onConfirm` runs after the client picks a service in its details sheet. */
export const ServiceSelection = ({ onConfirm }: { onConfirm?: () => void }) => {
    const { data }: { data: BookingData } = useBooking();
    // Services grouped by the business's categories (in its order), uncategorized last.
    const groups = useMemo(() => {
        const cats = (data.service_categories ?? []).map(c => ({ ...c, services: data.services.filter(s => s.category_id === c.id) })).filter(g => g.services.length)
        const known = new Set(cats.map(c => c.id))
        const rest = data.services.filter(s => !s.category_id || !known.has(s.category_id))
        return cats.length ? [...cats, ...(rest.length ? [{ id: 'other', name: 'More services', services: rest }] : [])] : []
    }, [data.service_categories, data.services])
    const [filter, setFilter] = useState<string>('all')
    const shown = groups.filter(g => filter === 'all' || g.id === filter)
    return (
        <div>
            <div className="mb-5">
                <h2 className="text-xl font-semibold" style={{ color: 'var(--t-text)', fontFamily: 'var(--t-font)' }}>Select Service</h2>
                <p className="text-sm mt-1" style={{ color: 'var(--t-muted)' }}>Pick a service to start the booking process</p>
            </div>
            {groups.length > 1 && (
                <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Categories" data-testid="category-tabs">
                    {[{ id: 'all', name: 'All' }, ...groups].map(g => (
                        <button key={g.id} type="button" role="tab" aria-selected={filter === g.id} onClick={() => setFilter(g.id)}
                            className="px-3.5 py-1.5 text-sm font-medium transition-colors"
                            style={{
                                borderRadius: 'var(--t-btn-r)',
                                border: `1px solid ${filter === g.id ? 'var(--t-primary)' : 'var(--t-border)'}`,
                                backgroundColor: filter === g.id ? 'var(--t-primary)' : 'var(--t-card)',
                                color: filter === g.id ? 'var(--t-primary-text)' : 'var(--t-text)',
                            }}>
                            {g.name}
                        </button>
                    ))}
                </div>
            )}
            {groups.length ? (
                <div className="flex flex-col gap-6">
                    {shown.map(g => (
                        <section key={g.id} aria-label={g.name}>
                            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--t-muted)' }}>{g.name}</h3>
                            <div className="grid lg:grid-cols-3 md:grid-cols-2 grid-cols-1 gap-3">
                                {g.services.map((service) => (
                                    <ServiceCard key={service.id} service={service} onConfirm={onConfirm} />
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            ) : (
                <div className="grid lg:grid-cols-3 md:grid-cols-2 grid-cols-1 gap-3">
                    {data.services.map((service) => (
                        <ServiceCard key={service.id} service={service} onConfirm={onConfirm} />
                    ))}
                </div>
            )}
        </div>
    )
}

const ServiceCard = ({ service, onConfirm }: { service: ServiceType; onConfirm?: () => void }) => {
    const { data, setData }: { data: BookingData, setData: Dispatch<SetStateAction<BookingData>> } = useBooking();
    const [selectedAddons, setSelectedAddons] = useState<Set<string>>(new Set<string>([...data.selectedAddons]))
    // Opens by itself when the client picked this service on the website and it has choices to make.
    const [openModal, setOpenModal] = useState<boolean>(data.focusServiceId === service.id)
    useEffect(() => {
        if (data.focusServiceId !== service.id) return
        setOpenModal(true)
        setData(prev => ({ ...prev, focusServiceId: '' }))
    }, [data.focusServiceId, service.id, setData])
    const selected = service.id === data.selectedService
    const styleOptions = useMemo(() => parseStyleOptions(service.style_options), [service.style_options])
    const [selection, setSelection] = useState<StyleSelection>(
        () => (selected && data.styleSelection) ? data.styleSelection : {}
    )

    // Same pricing the server charges; with style options the client must
    // pick a size/length before the total (and the Select button) is ready.
    const priced = useMemo(() => {
        const addons = ((service.addons as any[]) ?? [])
            .filter((a: any) => selectedAddons.has(a.id))
            .map((a: any) => ({ id: a.id, name: a.name, price: Number(a.price ?? 0) }))
        try {
            return { quote: quoteBooking(service, styleOptions ? selection : null, addons), error: null }
        } catch (err) {
            return { quote: null, error: err instanceof QuoteError ? err.message : 'Unavailable' }
        }
    }, [service, styleOptions, selection, selectedAddons])
    // Deals (src/features/deals): badge + struck-through price; all-in prices for California.
    const pricing = data.pricing
    const baseFrom = styleOptions ? startingPrice(service) : service.price
    const listing = pricing ? listingDeal(pricing.deals, service as any, baseFrom, pricing.today, pricing.growth) : null
    const badge = listing ? listingBadge(listing) : null
    const fromLabel = `${styleOptions ? 'From ' : ''}${money(shownCents(pricing, listing && !listing.partial ? listing.priceCents : baseFrom))}`
    const struck = listing && !listing.partial ? money(shownCents(pricing, baseFrom)) : null
    const modalDeal = pricing && priced.quote ? bestDeal(pricing.deals, {
        serviceId: service.id, categoryId: (service as any).category_id ?? null,
        optionKey: priced.quote.selectedOptions ? gridKey(priced.quote.selectedOptions.size?.id, priced.quote.selectedOptions.length?.id) : null,
        today: pricing.today, growth: pricing.growth, isNewClient: true,
    }, priced.quote.styleCents) : null
    const priceTag = (size: string) => (
        <span className={`${size} font-bold shrink-0`} style={{ color: 'var(--t-primary)', fontFamily: 'var(--t-font)' }}>
            {struck && <s className="mr-1 font-normal" style={{ color: 'var(--t-muted)' }}>{struck}</s>}
            {fromLabel}
        </span>
    )
    const dealBadge = badge && (
        <span data-testid="deal-badge" className="inline-flex max-w-full items-center gap-1 px-2 py-0.5 text-[11px] font-semibold" title={badge.detail}
            style={{ backgroundColor: 'var(--t-primary)', color: 'var(--t-primary-text)', borderRadius: 999 }}>
            {badge.label}
        </span>
    )

    return (
        <>
            {/* Service detail sheet: a bottom sheet on phones, a centered card on larger
                screens. It scrolls inside, with the total and Select button always in view
                (it used to grow past the screen, leaving the button unreachable on phones). */}
            {openModal && (
                <div
                    className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:px-4"
                    style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setOpenModal(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={service.name}
                        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden sm:max-h-[85dvh]"
                        style={{
                            backgroundColor: 'var(--t-card)',
                            border: '1px solid var(--t-border)',
                            borderRadius: 'var(--t-card-r)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Close */}
                        <div className="flex shrink-0 items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--t-border)' }}>
                            <h3 className="text-base font-semibold" style={{ color: 'var(--t-text)' }}>{service.name}</h3>
                            <button onClick={() => setOpenModal(false)} style={{ color: 'var(--t-muted)' }} className="-mr-2 flex h-10 w-10 items-center justify-center hover:opacity-70 transition-opacity" aria-label="Close">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                        {/* Image */}
                        {service.photo_url && (
                            <div className="w-full h-48 overflow-hidden">
                                <Image
                                    src={service.photo_url}
                                    alt={service.name}
                                    width={500}
                                    height={300}
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        )}

                        {/* Content */}
                        <div className="p-5 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <p className="min-w-0 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]" style={{ color: 'var(--t-muted)' }}>{service.description}</p>
                                {priceTag('text-base')}
                            </div>
                            {badge && (
                                <div className="flex flex-wrap items-center gap-2">
                                    {dealBadge}
                                    <span className="text-xs" style={{ color: 'var(--t-muted)' }}>{badge.detail}</span>
                                </div>
                            )}

                            <div style={{ height: 1, backgroundColor: 'var(--t-border)' }} />

                            {styleOptions && (
                                <>
                                    <StylePicker options={styleOptions} selection={selection} onChange={setSelection} />
                                    <div style={{ height: 1, backgroundColor: 'var(--t-border)' }} />
                                </>
                            )}

                            {/* Add-ons */}
                            <div className="space-y-2">
                                <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--t-muted)' }}>Add-ons</p>
                                {(service.addons as any[])?.length ? (
                                    (service.addons as any[]).map((addon: any) => (
                                        <label
                                            key={addon.id}
                                            onClick={(e) => {
                                                e.preventDefault()
                                                const next = new Set(selectedAddons)
                                                if (selectedAddons.has(addon.id)) next.delete(addon.id)
                                                else next.add(addon.id)
                                                setSelectedAddons(next)
                                                setData((prev) => ({ ...prev, selectedAddons: Array.from(next) }))
                                            }}
                                            className="flex min-h-12 items-center justify-between p-3 rounded-lg cursor-pointer transition-colors"
                                            style={{
                                                border: `1px solid ${selectedAddons.has(addon.id) ? 'var(--t-primary)' : 'var(--t-border)'}`,
                                                backgroundColor: selectedAddons.has(addon.id) ? 'rgba(var(--t-primary), 0.04)' : 'transparent',
                                            }}
                                        >
                                            <div className="flex items-center gap-3">
                                                {/* Custom checkbox */}
                                                <div
                                                    className="flex items-center justify-center rounded-md shrink-0 transition-colors"
                                                    style={{
                                                        width: 18, height: 18,
                                                        border: selectedAddons.has(addon.id) ? 'none' : '1.5px solid var(--t-border)',
                                                        backgroundColor: selectedAddons.has(addon.id) ? 'var(--t-primary)' : 'transparent',
                                                    }}
                                                >
                                                    {selectedAddons.has(addon.id) && <Check size={11} color="var(--t-primary-text)" strokeWidth={3} />}
                                                </div>
                                                <p className="text-sm" style={{ color: 'var(--t-text)' }}>{addon.name}</p>
                                            </div>
                                            <span className="text-sm font-semibold" style={{ color: 'var(--t-text)' }}>+{money(Number(addon.price ?? 0))}</span>
                                        </label>
                                    ))
                                ) : (
                                    <p className="text-sm" style={{ color: 'var(--t-muted)' }}>No add-ons available</p>
                                )}
                            </div>
                        </div>
                        </div>

                        {/* Footer */}
                        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-[max(20px,env(safe-area-inset-bottom))]" style={{ borderTop: '1px solid var(--t-border)', paddingTop: 16 }}>
                            <div>
                                <span className="text-xs" style={{ color: 'var(--t-muted)' }}>Total</span>
                                {priced.quote && modalDeal && (
                                    <s className="ml-2 text-sm" style={{ color: 'var(--t-muted)' }}>{money(shownCents(pricing, priced.quote.totalCents))}</s>
                                )}
                                <span className="ml-2 text-lg font-bold" style={{ color: 'var(--t-primary)', fontFamily: 'var(--t-font)' }}>
                                    {priced.quote ? money(shownCents(pricing, priced.quote.totalCents - (modalDeal?.cents ?? 0))) : '—'}
                                </span>
                                <p className="text-xs" style={{ color: 'var(--t-muted)' }}>
                                    {priced.quote ? duration(priced.quote.durationMinutes) : priced.error}
                                </p>
                            </div>
                            <button
                                disabled={!priced.quote}
                                onClick={() => {
                                    if (!priced.quote) return
                                    setData((prev) => ({
                                        ...prev,
                                        selectedService: service.id,
                                        styleSelection: styleOptions ? selection : null,
                                        // A different service may have different prep.
                                        acknowledged: prev.selectedService === service.id ? prev.acknowledged : false,
                                    }))
                                    setOpenModal(false)
                                    onConfirm?.()
                                }}
                                className="min-h-11 shrink-0 text-sm font-medium px-5 py-2 transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                                style={{
                                    backgroundColor: 'var(--t-primary)',
                                    color: 'var(--t-primary-text)',
                                    borderRadius: 'var(--t-btn-r)',
                                    border: 'none',
                                }}
                            >
                                Select Service
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Service card */}
            <div
                onClick={() => setOpenModal(true)}
                className="cursor-pointer overflow-hidden transition-all duration-200"
                style={{
                    border: `${selected ? 2 : 1}px solid ${selected ? 'var(--t-primary)' : 'var(--t-border)'}`,
                    borderRadius: 'var(--t-card-r)',
                    backgroundColor: 'var(--t-card)',
                    boxShadow: selected ? '0 0 0 3px rgba(252,97,97,0.12)' : undefined,
                }}
            >
                {/* No photo: just the name, price and description, not an empty "No Image" box. */}
                {service.photo_url?.length ? (
                    <div className="w-full h-32 overflow-hidden">
                        <Image
                            src={service.photo_url}
                            alt={service.name}
                            width={300}
                            height={200}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                    </div>
                ) : null}
                <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold" style={{ color: 'var(--t-text)' }}>{service.name}</p>
                        {priceTag('text-sm')}
                    </div>
                    {dealBadge}
                    <p className="text-xs line-clamp-2 whitespace-pre-line" style={{ color: 'var(--t-muted)' }}>{service.description}</p>
                </div>
            </div>
        </>
    )
}
