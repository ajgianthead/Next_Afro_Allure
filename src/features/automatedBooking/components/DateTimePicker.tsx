'use client'

import { quoteForBooking } from '../hooks/useBookingQuote'
import { BookingData } from "@/features/automatedBooking/context/BookingDataContext";
import { ServiceType } from "@/lib/service/Service";
import { DateTime } from "luxon";
import React, { Dispatch, SetStateAction, useEffect, useState } from "react";
import { startTimesByDay } from "@/features/availability/slots";
import { parseScheduling, restFor, slotRules } from "@/features/availability/scheduling";
import { Loader2 } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { useBooking } from "../hooks/useBookingData";
import { WaitlistForm } from "./WaitlistForm";
import { ReleaseBanner } from "./ReleaseBanner";
import { parseBookingWindow, releaseSentence, windowState } from "../bookingWindow";


export const DateTimePicker = () => {
    const userZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { data, setData }: { data: BookingData, setData: Dispatch<SetStateAction<BookingData>> } = useBooking();
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(
        data.selectedDateTime.start
            ? DateTime.fromISO(data.selectedDateTime.start).setZone(userZone).toJSDate()
            : undefined
    );
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [month, setMonth] = useState<Date>(() => selectedDate ?? new Date())
    const [slotsLoading, setSlotsLoading] = useState<boolean>(false)
    const [slots, setSlots] = useState<Record<string, string[]>>({})
    // The days `slots` covers (ISO dates): a day in this range with no start times is closed or full.
    const [loadedRange, setLoadedRange] = useState<{ from: string; to: string } | null>(null)
    const [currSlots, setCurrSlots] = useState<DateTime[]>([]);

    // Real duration for the chosen size/length (falls back to the service length).
    const getServiceLength = () =>
        quoteForBooking(data).quote?.durationMinutes
        ?? data.services.find((s: ServiceType) => s.id === data.selectedService)?.length ?? 60

    // Start times for the chosen service, from the business's hours (read in
    // its timezone), grouped by the client's calendar day.
    const getData = async (startDate: string, endDate: string) => {
        const availability = data.services.find((s) => s.id === data.selectedService)?.availability
        // The business's scheduling rules: smart start times, breaks, rest, limits.
        const scheduling = parseScheduling((data.booking_policy as any)?.scheduling)
        const service = data.services.find((s) => s.id === data.selectedService)
        const result = startTimesByDay({
            schedule: data.availabilities?.find((el: any) => el.id === availability) as any,
            busy: data.appointments ?? [],
            from: startDate,
            to: endDate,
            tz: data.business_timezone,
            displayZone: userZone,
            durationMinutes: getServiceLength(),
            rules: slotRules(scheduling, { services: data.services as any, restAfterMinutes: restFor(scheduling, service as any) }),
        })
        setSlots(result)
        setLoadedRange({
            from: DateTime.fromISO(startDate).setZone(userZone).toISODate()!,
            to: DateTime.fromISO(endDate).setZone(userZone).toISODate()!,
        })
        return result
    }

    /** The last day a month's calendar grid shows (up to six weeks, into the next month). */
    const gridEnd = (m: Date) => DateTime.fromJSDate(m).setZone(userZone).startOf('month').plus({ days: 41 }).endOf('day')

    const buildSlotsForDay = (starts: string[]): DateTime[] =>
        starts.map(iso => DateTime.fromISO(iso).setZone(userZone))

    useEffect(() => {
        const initialize = async () => {
            if (data.availabilities && Object.keys(data.availabilities).length) {
                const startDate = DateTime.now().setZone(userZone).startOf("day").toISO()!
                // Through the last day the month on show displays (its grid runs into next month).
                const endDate = gridEnd(month).toISO()!
                const result = await getData(startDate, endDate)
                if (data.selectedDateTime.start) {
                    const key = DateTime.fromISO(data.selectedDateTime.start).setZone(userZone).toISODate()!
                    const fetchedSlots = result[key]
                    if (fetchedSlots?.length) setCurrSlots(buildSlotsForDay(fetchedSlots))
                }
            }
            setIsLoading(false)
        }
        initialize()
    }, [data.availabilities, data.appointments])

    // The calendar's month is kept here: it used to be hidden behind a spinner
    // while loading, which remounted it on the current month, so clients
    // could never get past this month.
    const handleMonthChange = async (month: Date) => {
        setMonth(month)
        // The grid starts in the previous month and runs into the next one:
        // load every day it shows, so next month's first days can be picked here.
        const first = DateTime.fromJSDate(month).setZone(userZone).startOf('month').minus({ days: 7 })
        const today = DateTime.now().setZone(userZone).startOf('day')
        await getData((first < today ? today : first).toISO()!, gridEnd(month).toISO()!)
    }

    const handleDateSelect = async (day: Date | undefined) => {
        if (!day) return
        setSelectedDate(day)
        setSlotsLoading(true)
        const luxonDay = DateTime.fromJSDate(day).setZone(userZone)
        const key = luxonDay.toISODate()!
        const fetchedSlots = slots[key]
        if (!fetchedSlots || fetchedSlots.length === 0) {
            setCurrSlots([])
            setSlotsLoading(false)
            return
        }
        setCurrSlots(buildSlotsForDay(fetchedSlots))
        setSlotsLoading(false)
    }

    // When clients can book (Booking settings): rolling, a month at a time, or through a date.
    // Worked out in the business's time zone, so a client elsewhere sees the same dates.
    const businessZone = data.business_timezone || userZone
    const windowNow = windowState(parseBookingWindow((data.booking_policy as any).bookingWindow), data.booking_policy.bookAheadValue, DateTime.now().setZone(businessZone))

    const isDisabled = (day: Date): boolean => {
        const luxon = DateTime.fromJSDate(day).setZone(userZone)
        const today = DateTime.now().setZone(userZone).startOf('day')
        if (luxon < today) return true
        if (!windowNow.lastDay || luxon.toISODate()! > windowNow.lastDay.toISODate()!) return true
        // Closed or fully booked: no start times on a day we have times for.
        const key = luxon.toISODate()!
        if (loadedRange && key >= loadedRange.from && key <= loadedRange.to) return !(slots[key]?.length)
        return false
    }

    const selectedLuxon = selectedDate ? DateTime.fromJSDate(selectedDate).setZone(userZone) : null

    return (
        <div>
            <div className="mb-5">
                <h2 className="text-xl font-semibold" style={{ color: 'var(--t-text)', fontFamily: 'var(--t-font)' }}>Select Date & Time</h2>
                <p className="text-sm mt-1" style={{ color: 'var(--t-muted)' }}>Pick a date and time from the available slots</p>
                {data.business_timezone && DateTime.now().setZone(userZone).offset !== DateTime.now().setZone(data.business_timezone).offset && (
                    <p className="text-xs mt-1" style={{ color: 'var(--t-muted)' }}>
                        Times are shown in your time zone ({DateTime.now().setZone(userZone).toFormat('ZZZZ')}).
                    </p>
                )}
            </div>

            {isLoading ? (
                <div className="flex justify-center items-center py-20">
                    <Loader2 size={28} className="animate-spin" style={{ color: 'var(--t-primary)' }} />
                </div>
            ) : (
                <>
                {windowNow.nextRelease && (
                    <ReleaseBanner sentence={releaseSentence(windowNow.nextRelease)} businessId={data.business_id} canNotify={data.plan_type === 'GROWTH'} />
                )}
                <div
                    className="grid md:grid-cols-2 grid-cols-1 overflow-hidden"
                    style={{
                        border: '1px solid var(--t-border)',
                        borderRadius: 'var(--t-card-r)',
                        backgroundColor: 'var(--t-card)',
                    }}
                >
                    {/* Calendar */}
                    {/* The calendar takes the booking theme's colors instead of the app's white. */}
                    <div
                        className="flex justify-center py-4"
                        style={{
                            borderRight: '1px solid var(--t-border)',
                            color: 'var(--t-text)',
                            '--background': 'var(--t-card)',
                            '--popover': 'var(--t-card)',
                            '--foreground': 'var(--t-text)',
                            '--muted': 'color-mix(in srgb, var(--t-text) 8%, var(--t-card))',
                            '--muted-foreground': 'var(--t-muted)',
                            '--primary': 'var(--t-primary)',
                            '--primary-foreground': 'var(--t-primary-text)',
                            '--accent': 'color-mix(in srgb, var(--t-primary) 18%, var(--t-card))',
                            '--accent-foreground': 'var(--t-text)',
                            '--ring': 'var(--t-primary)',
                        } as React.CSSProperties}
                    >
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={handleDateSelect}
                            month={month}
                            onMonthChange={handleMonthChange}
                            disabled={isDisabled}
                            fromDate={new Date()}
                        />
                    </div>

                    {/* Time slots */}
                    <div className="flex flex-col p-4" style={{ maxHeight: 360, overflowY: 'auto' }}>
                        {selectedLuxon ? (
                            <>
                                <p className="text-sm font-semibold mb-3" style={{ color: 'var(--t-text)', fontFamily: 'var(--t-font)' }}>
                                    {selectedLuxon.toFormat("cccc, LLLL dd")}
                                </p>
                                <div style={{ height: 1, backgroundColor: 'var(--t-border)', marginBottom: 12 }} />
                                {slotsLoading ? (
                                    <div className="flex justify-center items-center py-8">
                                        <Loader2 size={20} className="animate-spin" style={{ color: 'var(--t-primary)' }} />
                                    </div>
                                ) : currSlots.length === 0 ? (
                                    <p className="text-sm text-center mt-6" style={{ color: 'var(--t-muted)' }}>
                                        No availability on this date. Please select another.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2">
                                        {currSlots.map((time, i) => (
                                            <TimeSlot key={i} startTime={time} userZone={userZone} />
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="text-sm mt-6 text-center" style={{ color: 'var(--t-muted)' }}>
                                Select a date to see available times
                            </p>
                        )}
                    </div>
                </div>
                </>
            )}

            {!isLoading && data.waitlist_enabled && (
                <div className="mt-4">
                    <WaitlistForm
                        businessId={data.business_id}
                        serviceId={data.selectedService || null}
                        initialDate={selectedLuxon?.toISODate() ?? null}
                        defaults={data.clientInfo}
                    />
                </div>
            )}
        </div>
    )
}

const TimeSlot = ({ startTime, userZone }: { startTime: DateTime; userZone: string }) => {
    const { data, setData }: { data: BookingData, setData: Dispatch<SetStateAction<BookingData>> } = useBooking();
    const serviceLength = quoteForBooking(data).quote?.durationMinutes
        ?? data.services.find((s) => s.id === data.selectedService)?.length ?? 60
    const start = startTime.setZone(userZone).toLocaleString(DateTime.TIME_SIMPLE)
    const endTime = startTime.setZone(userZone).plus({ minutes: serviceLength }).toISO()!
    const selected = startTime.toISO() === data.selectedDateTime.start && endTime === data.selectedDateTime.end

    return (
        <button
            type="button"
            onClick={() => setData((prev) => ({
                ...prev,
                selectedDateTime: { start: startTime.toISO()!, end: endTime }
            }))}
            className="text-sm font-medium text-center px-3 py-2.5 transition-colors"
            style={{
                borderRadius: 'var(--t-input-r)',
                border: selected ? `2px solid var(--t-primary)` : '1px solid var(--t-border)',
                backgroundColor: selected ? 'var(--t-primary)' : 'var(--t-card)',
                color: selected ? 'var(--t-primary-text)' : 'var(--t-text)',
            }}
        >
            {start}
        </button>
    )
}
