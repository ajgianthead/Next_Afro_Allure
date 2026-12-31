'use client'

// Day Timeline: one day as a timeline of booked appointments, rest times,
// breaks and open gaps, with what fits in each gap and the start times
// clients see right now. Built from the same rules engine as the booking page.

import { useMemo, useState, useTransition } from 'react'
import { DateTime } from 'luxon'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Coffee, Lock, Plus, Timer, X } from 'lucide-react'
import { useManualBooking } from '../../hooks/useManualBooking'
import type { AppointmentEvent } from '../../types'
import { dayPlans, daySegments, startTimes, type Interval } from '@/features/availability/slots'
import { bookableOptions, durationLabel, parseScheduling, restFor, slotRules, timeToMinutes, type BookableOption } from '@/features/availability/scheduling'
import { setAppointmentRestAction, setDayBreaksAction } from '@/features/availability/server/timelineActions'
import type { TimeRange } from '@/features/availability/utils'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'
const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const RED = '#FC6161'
const GOLD = '#C9974A'
const PX_PER_MIN = 1.1

export interface TimelineAvailability { id: string; name: string; data: any }

type Row =
    | { kind: 'appt'; start: number; end: number; event: AppointmentEvent }
    | { kind: 'rest'; start: number; end: number; event: AppointmentEvent; minutes: number; custom: boolean }
    | { kind: 'break'; start: number; end: number; index: number }
    | { kind: 'open'; start: number; end: number }
    | { kind: 'closed'; start: number; end: number; label: string }

const HIDDEN: AppointmentEvent['status'][] = ['CANCELLED', 'DENIED']

export function TimelineView({ currentDate, onSelectEvent, availabilities, defaultAvailabilityId, timezone, growth }: {
    currentDate: Date
    onSelectEvent: (e: AppointmentEvent) => void
    availabilities: TimelineAvailability[]
    defaultAvailabilityId: string | null
    timezone: string
    growth: boolean
}) {
    const router = useRouter()
    const { manualBookingData, setManualBookingData } = useManualBooking()
    const [pending, startTransition] = useTransition()
    const [availabilityId, setAvailabilityId] = useState(defaultAvailabilityId ?? availabilities[0]?.id ?? '')
    const [picked, setPicked] = useState<Record<number, number>>({})
    const [editingBreaks, setEditingBreaks] = useState<TimeRange[] | null>(null)

    const services = (manualBookingData?.services ?? []) as any[]
    const scheduling = parseScheduling((manualBookingData?.policy as any)?.scheduling)
    const schedule = availabilities.find(a => a.id === availabilityId)?.data
    const day = DateTime.fromJSDate(currentDate).setZone(timezone).startOf('day')
    const dateKey = day.toISODate()!
    const fmt = (t: number) => DateTime.fromMillis(t, { zone: timezone }).toFormat('h:mm a')

    const model = useMemo(() => {
        const plan = dayPlans(schedule, day.toMillis(), day.endOf('day').toMillis(), timezone).find(p => p.date === dateKey)
        const dayStart = day.toMillis(), dayEnd = day.endOf('day').toMillis()
        const appts = (manualBookingData?.appointmentEvents ?? [])
            .filter(e => !HIDDEN.includes(e.status) && +new Date(e.end) > dayStart && +new Date(e.start) < dayEnd)
            .sort((a, b) => +new Date(a.start) - +new Date(b.start))
        const restOf = (e: AppointmentEvent) => e.restMinutes ?? scheduling.restMinutes
        const busy: Interval[] = appts.map(e => ({ start: +new Date(e.start), end: +new Date(e.end) + restOf(e) * 60_000 }))
        const rows: Row[] = []
        for (const e of appts) {
            rows.push({ kind: 'appt', start: +new Date(e.start), end: +new Date(e.end), event: e })
            const r = restOf(e)
            if (r > 0) rows.push({ kind: 'rest', start: +new Date(e.end), end: +new Date(e.end) + r * 60_000, event: e, minutes: r, custom: e.restMinutes !== null && e.restMinutes !== undefined })
        }
        plan?.breaks.forEach((b, index) => rows.push({ kind: 'break', start: b.start, end: b.end, index }))
        // Time after the finish-by can't hold an appointment: shown as closed, not open.
        const finishMin = scheduling.finishBy ? timeToMinutes(scheduling.finishBy) : NaN
        const finishAt = Number.isFinite(finishMin) ? day.set({ hour: Math.floor(finishMin / 60), minute: finishMin % 60 }).toMillis() : Infinity
        const segments = (plan ? daySegments(plan, busy) : []).map(s => ({ ...s, end: Math.min(s.end, finishAt) })).filter(s => s.end > s.start)
        for (const s of segments) rows.push({ kind: 'open', start: s.start, end: s.end })
        if (plan && finishAt < Infinity) {
            const close = plan.open[plan.open.length - 1]?.end ?? finishAt
            if (close > finishAt) rows.push({ kind: 'closed', start: finishAt, end: close, label: `After your finish-by time (${fmt(finishAt)}): no appointments end here` })
        }
        if (plan?.open.length) {
            const first = Math.min(plan.open[0].start, ...rows.map(r => r.start))
            const last = Math.max(plan.open[plan.open.length - 1].end, ...rows.map(r => r.end))
            rows.push({ kind: 'closed', start: first - 60 * 60_000, end: plan.open[0].start, label: `Opens ${fmt(plan.open[0].start)}` })
            rows.push({ kind: 'closed', start: plan.open[plan.open.length - 1].end + 1, end: last + 60 * 60_000, label: `Closes ${fmt(plan.open[plan.open.length - 1].end)}` })
        }
        rows.sort((a, b) => a.start - b.start || (a.kind === 'appt' ? -1 : 1))
        const openMinutes = segments.reduce((sum, s) => sum + (s.end - s.start) / 60_000, 0)
        const bookedMinutes = appts.reduce((sum, e) => sum + (+new Date(e.end) - +new Date(e.start)) / 60_000, 0)
        const revenue = appts.reduce((sum, e) => sum + Number(e.paidAmount ?? 0) + Number(e.amountDue ?? 0), 0)
        return { plan, appts, busy, rows: rows.filter(r => r.end > r.start), openMinutes, bookedMinutes, revenue }
    }, [schedule, dateKey, manualBookingData?.appointmentEvents, scheduling.restMinutes, scheduling.finishBy, timezone])

    const options = useMemo(() => bookableOptions(services as any), [services])

    /** Start times clients see now for an option, inside one open gap. */
    const clientTimes = (o: BookableOption, gap: { start: number; end: number }) => {
        if (!schedule) return []
        const service = services.find(s => s.id === o.serviceId)
        // Busy for limits: the whole month around the day.
        const all = (manualBookingData?.appointmentEvents ?? []).filter(e => !HIDDEN.includes(e.status))
            .map(e => ({ start: +new Date(e.start), end: +new Date(e.end) + (e.restMinutes ?? scheduling.restMinutes) * 60_000 }))
        return startTimes({
            schedule, busy: all, from: day.toMillis(), to: day.endOf('day').toMillis(), tz: timezone, durationMinutes: o.minutes,
            rules: slotRules(scheduling, { services: services as any, restAfterMinutes: restFor(scheduling, service) }),
        }).filter(t => t >= gap.start && t < gap.end)
    }

    const bookAt = (t: number, o?: BookableOption) => {
        setManualBookingData?.(prev => ({
            ...prev,
            openCreateAppointment: true,
            newAppointmentData: {
                ...prev.newAppointmentData,
                date: DateTime.fromMillis(t, { zone: timezone }).toJSDate(),
                start: DateTime.fromMillis(t, { zone: timezone }).toFormat('HH:mm'),
                end: o ? DateTime.fromMillis(t + o.minutes * 60_000, { zone: timezone }).toFormat('HH:mm') : '',
                serviceId: o?.serviceId ?? prev.newAppointmentData.serviceId,
                ...(o && (o.sizeId || o.lengthId) ? { styleSelection: { sizeId: o.sizeId, lengthId: o.lengthId } } : {}),
            } as any,
        }))
    }

    const dayBreaks = (): TimeRange[] => (model.plan?.breaks ?? []).map(b => {
        const s = DateTime.fromMillis(b.start, { zone: timezone }), e = DateTime.fromMillis(b.end, { zone: timezone })
        return { start: { hour: s.hour, minute: s.minute }, end: { hour: e.hour, minute: e.minute } }
    })
    const saveBreaks = (breaks: TimeRange[]) => startTransition(async () => {
        const res = await setDayBreaksAction(availabilityId, day.toFormat('yyyy/MM/dd'), breaks)
        if (!res.ok) { toast.error(res.error); return }
        setEditingBreaks(null)
        toast.success('Breaks updated for this day')
        router.refresh()
    })
    const saveRest = (e: AppointmentEvent, minutes: number | null) => startTransition(async () => {
        const res = await setAppointmentRestAction(e.id, minutes)
        if (!res.ok) { toast.error(res.error); return }
        toast.success('Rest time updated')
        router.refresh()
    })

    const dayLimit = scheduling.limits.day
    const dayFull = !!dayLimit && model.appts.length >= dayLimit
    const usd = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`

    return (
        <div className="flex flex-col gap-4" data-testid="timeline-view">
            {/* Summary */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border bg-white px-5 py-4" style={{ borderColor: LINE }}>
                <div>
                    <p style={{ fontFamily: SERIF, fontSize: 18, color: INK }}>{day.toFormat('cccc, LLLL d')}</p>
                    {availabilities.length > 1 && (
                        <label className="mt-1 flex items-center gap-2 text-xs" style={{ color: MUTED }}>
                            Hours from
                            <select aria-label="Hours from" value={availabilityId} onChange={e => setAvailabilityId(e.target.value)} className="h-7 rounded-md border px-1.5 text-xs" style={{ borderColor: LINE, color: INK }}>
                                {availabilities.map(a => <option key={a.id} value={a.id}>{a.name || 'Availability'}</option>)}
                            </select>
                        </label>
                    )}
                </div>
                <Stat label="Appointments" value={`${model.appts.length}${dayLimit ? ` of ${dayLimit}` : ''}`} />
                <Stat label="Booked" value={durationLabel(Math.round(model.bookedMinutes)) || '0m'} />
                <Stat label="Open" value={durationLabel(Math.round(model.openMinutes)) || '0m'} />
                {growth
                    ? <Stat label="Booked revenue" value={usd(model.revenue)} />
                    : <span className="flex items-center gap-1 text-xs" style={{ color: GOLD }}><Lock size={11} /> Revenue with Growth</span>}
            </div>

            {dayFull && (
                <p className="rounded-xl px-4 py-2 text-sm" role="status" style={{ background: 'rgba(201,151,74,0.12)', color: '#8A5A12' }}>
                    Your limit of {dayLimit} appointments a day is reached, so clients can’t book more today. You still can.
                </p>
            )}

            {!schedule || !model.plan?.open.length ? (
                <div className="rounded-2xl border bg-white px-5 py-10 text-center text-sm" style={{ borderColor: LINE, color: MUTED }}>
                    {schedule ? 'Closed this day.' : 'No availability to show.'}
                    {model.appts.length > 0 && ` ${model.appts.length} appointment${model.appts.length === 1 ? '' : 's'} booked anyway.`}
                </div>
            ) : (
                <div className="flex flex-col overflow-hidden rounded-2xl border bg-white" style={{ borderColor: LINE }}>
                    {model.rows.map((r, i) => {
                        const minutes = Math.round((r.end - r.start) / 60_000)
                        const height = r.kind === 'closed' ? 40 : Math.max(r.kind === 'open' ? 64 : 44, minutes * PX_PER_MIN)
                        const time = r.kind === 'closed' ? '' : `${fmt(r.start)} – ${fmt(r.end)}`
                        return (
                            <div key={`${r.kind}-${r.start}-${i}`} className="flex border-b last:border-b-0" style={{ borderColor: '#F0EBE3', minHeight: height }} data-row={r.kind}>
                                <div className="w-24 flex-none px-3 py-2 text-[11px] tabular-nums sm:w-36" style={{ color: MUTED }}>{time}</div>
                                <div className="min-w-0 flex-1 py-1.5 pr-3">
                                    {r.kind === 'appt' && (
                                        <button type="button" onClick={() => onSelectEvent(r.event)} className="flex h-full w-full flex-col items-start rounded-lg px-3 py-2 text-left"
                                            style={{ background: 'rgba(252,97,97,0.1)', borderLeft: `3px solid ${RED}` }}>
                                            <span className="text-sm font-medium" style={{ color: INK }}>{r.event.clientData.firstName} {r.event.clientData.lastName}</span>
                                            <span className="text-xs" style={{ color: MUTED }}>{r.event.serviceData.name}{optionText(r.event)} · {durationLabel(minutes)}</span>
                                        </button>
                                    )}
                                    {r.kind === 'rest' && (
                                        <div className="flex h-full items-center gap-2 rounded-lg px-3 text-xs" style={{ background: 'repeating-linear-gradient(45deg,#FAF7F2,#FAF7F2 6px,#F3EFE8 6px,#F3EFE8 12px)', color: MUTED }}>
                                            <Timer size={13} /> Rest {durationLabel(r.minutes)}{r.custom ? '' : ' (default)'}
                                            <select aria-label={`Rest after ${r.event.clientData.firstName}`} disabled={pending} value={r.custom ? String(r.minutes) : 'default'}
                                                onChange={e => saveRest(r.event, e.target.value === 'default' ? null : Number(e.target.value))}
                                                className="ml-auto h-7 rounded-md border bg-white px-1.5 text-xs" style={{ borderColor: LINE, color: INK }}>
                                                <option value="default">Default ({durationLabel(scheduling.restMinutes) || 'none'})</option>
                                                {[0, 5, 10, 15, 20, 30, 45, 60, 90].map(m => <option key={m} value={m}>{m ? durationLabel(m) : 'Skip rest'}</option>)}
                                            </select>
                                        </div>
                                    )}
                                    {r.kind === 'break' && (
                                        <div className="flex h-full items-center gap-2 rounded-lg px-3 text-xs" style={{ background: '#F3EFE8', color: INK }}>
                                            <Coffee size={13} /> Break
                                            <button type="button" disabled={pending} aria-label="Remove this break today" className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 hover:bg-white" style={{ color: MUTED }}
                                                onClick={() => saveBreaks(dayBreaks().filter((_, j) => j !== r.index))}>
                                                <X size={12} /> Remove today
                                            </button>
                                        </div>
                                    )}
                                    {r.kind === 'open' && (
                                        <OpenGap gap={r} minutes={minutes} options={options} picked={picked[r.start]} onPick={idx => setPicked(p => ({ ...p, [r.start]: idx }))}
                                            clientTimes={clientTimes} fmt={fmt} onBook={bookAt} full={dayFull ? 'full' : null} />
                                    )}
                                    {r.kind === 'closed' && <div className="flex h-full items-center px-3 text-xs" style={{ color: '#B8AFA6' }}>{r.label}</div>}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* This day's breaks */}
            {schedule && model.plan?.open.length ? (
                editingBreaks ? (
                    <div className="flex flex-col gap-2 rounded-2xl border bg-white p-4" style={{ borderColor: LINE }}>
                        <p className="text-sm font-medium" style={{ color: INK }}>Breaks on {day.toFormat('LLL d')} only</p>
                        {editingBreaks.map((b, i) => (
                            <div key={i} className="flex items-center gap-2 text-sm">
                                <input type="time" aria-label={`Day break ${i + 1} start`} value={hhmm(b.start)} onChange={e => setEditingBreaks(editingBreaks.map((x, j) => (j === i ? { ...x, start: point(e.target.value) } : x)))}
                                    className="h-8 rounded-lg border px-2" style={{ borderColor: LINE }} />–
                                <input type="time" aria-label={`Day break ${i + 1} end`} value={hhmm(b.end)} onChange={e => setEditingBreaks(editingBreaks.map((x, j) => (j === i ? { ...x, end: point(e.target.value) } : x)))}
                                    className="h-8 rounded-lg border px-2" style={{ borderColor: LINE }} />
                                <button type="button" aria-label={`Remove day break ${i + 1}`} onClick={() => setEditingBreaks(editingBreaks.filter((_, j) => j !== i))} style={{ color: MUTED }}><X size={14} /></button>
                            </div>
                        ))}
                        <div className="flex flex-wrap items-center gap-3">
                            <button type="button" className="flex items-center gap-1 text-xs font-medium" style={{ color: INK }}
                                onClick={() => setEditingBreaks([...editingBreaks, { start: { hour: 12, minute: 0 }, end: { hour: 13, minute: 0 } }])}><Plus size={13} /> Add a break</button>
                            <button type="button" disabled={pending} onClick={() => saveBreaks(editingBreaks)} className="ml-auto rounded-full px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50" style={{ background: INK }}>Save for this day</button>
                            <button type="button" onClick={() => setEditingBreaks(null)} className="text-xs" style={{ color: MUTED }}>Cancel</button>
                        </div>
                    </div>
                ) : (
                    <button type="button" onClick={() => setEditingBreaks(dayBreaks())} className="flex items-center gap-1.5 self-start text-sm font-medium" style={{ color: INK }}>
                        <Coffee size={14} /> Edit breaks for this day
                    </button>
                )
            ) : null}
        </div>
    )
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: MUTED }}>{label}</p>
            <p className="text-sm font-medium tabular-nums" style={{ color: INK }}>{value}</p>
        </div>
    )
}

function OpenGap({ gap, minutes, options, picked, onPick, clientTimes, fmt, onBook, full }: {
    gap: { start: number; end: number }
    minutes: number
    options: BookableOption[]
    picked: number | undefined
    onPick: (i: number) => void
    clientTimes: (o: BookableOption, gap: { start: number; end: number }) => number[]
    fmt: (t: number) => string
    onBook: (t: number, o?: BookableOption) => void
    /** The day's limit is reached. */
    full: string | null
}) {
    const fits = options.map((o, i) => ({ o, i })).filter(x => x.o.minutes <= minutes)
    const tooLong = options.length - fits.length
    const chosen = fits.find(x => x.i === picked) ?? fits[0]
    const times = chosen ? clientTimes(chosen.o, gap) : []
    return (
        <div className="flex h-full flex-col gap-1.5 rounded-lg px-3 py-2" style={{ border: '1.5px dashed #D9CFC0' }} data-testid="open-gap">
            <p className="text-xs font-semibold" style={{ color: full ? MUTED : '#3F7D4E' }}>{durationLabel(minutes)} open</p>
            {fits.length ? (
                <>
                    <div className="flex flex-wrap gap-1.5" aria-label="Fits in this gap">
                        {fits.slice(0, 8).map(({ o, i }) => (
                            <button key={i} type="button" onClick={() => onPick(i)} className="rounded-full px-2.5 py-0.5 text-[11px]"
                                style={{ fontSize: 11, border: `1px solid ${chosen?.i === i ? INK : LINE}`, background: chosen?.i === i ? INK : '#fff', color: chosen?.i === i ? '#fff' : INK }}>
                                {o.label} · {durationLabel(o.minutes)}
                            </button>
                        ))}
                        {fits.length > 8 && <span className="text-[11px]" style={{ color: MUTED }}>+{fits.length - 8} more</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: MUTED }}>
                        {times.length ? (
                            <>Clients see:
                                {times.map(t => (
                                    <button key={t} type="button" onClick={() => onBook(t, chosen!.o)} className="rounded-md px-2 py-0.5 font-medium" style={{ fontSize: 11, background: '#F3EFE8', color: INK }}>{fmt(t)}</button>
                                ))}
                            </>
                        ) : <>{full ? 'Clients can’t book this day.' : 'Clients aren’t offered a time here for this one.'}</>}
                        <button type="button" onClick={() => onBook(gap.start, chosen?.o)} className="ml-auto underline" style={{ fontSize: 11 }}>Book at another time</button>
                    </div>
                </>
            ) : (
                <p className="text-[11px]" style={{ color: MUTED }}>Too short for any service{tooLong ? '' : ''}.</p>
            )}
        </div>
    )
}

const hhmm = (p: TimeRange['start']) => (p ? `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}` : '')
const point = (v: string) => { const [hour, minute] = v.split(':').map(Number); return Number.isFinite(hour) ? { hour, minute } : null }

function optionText(e: AppointmentEvent): string {
    const o = e.selectedOptions as { size?: { label?: string } | null; length?: { label?: string } | null } | null | undefined
    const parts = [o?.size?.label, o?.length?.label].filter(Boolean)
    return parts.length ? ` — ${parts.join(' · ')}` : ''
}
