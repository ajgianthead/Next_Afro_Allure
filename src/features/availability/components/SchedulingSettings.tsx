'use client'

import { useMemo, useState } from 'react'
import { DateTime } from 'luxon'
import { Lock, Plus, RotateCcw, X } from 'lucide-react'
import { startTimes } from '../slots'
import {
    bookableOptions, durationLabel, resolveGap, restFor, schedulingProblem, slotRules, timeLabel,
    type BookableService, type GapSetting, type SchedulingSettings,
} from '../scheduling'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const GOLD = '#C9974A'
const SOFT = '#FAF7F2'
const inputStyle = { borderColor: LINE, color: INK, backgroundColor: SOFT } as const

const STEPS = [5, 10, 15, 20, 30, 45, 60, 90, 120]

function GrowthBadge() {
    return (
        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal" style={{ backgroundColor: 'rgba(201,151,74,0.1)', color: GOLD }}>
            <Lock size={10} />Growth
        </span>
    )
}

function Heading({ children }: { children: React.ReactNode }) {
    return <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>{children}</p>
}

/** A list of "HH:mm" times as removable chips, with an add box. */
function TimeChips({ value, onChange, label, disabled }: { value: string[]; onChange: (v: string[]) => void; label: string; disabled?: boolean }) {
    const [draft, setDraft] = useState('09:00')
    const add = () => {
        if (!draft || value.includes(draft)) return
        onChange([...value, draft].sort())
    }
    return (
        <div className="flex flex-wrap items-center gap-2">
            {value.map(t => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm" style={{ border: `1px solid ${LINE}`, color: INK, background: '#fff' }}>
                    {timeLabel(t)}
                    <button type="button" aria-label={`Remove ${timeLabel(t)}`} onClick={() => onChange(value.filter(x => x !== t))} style={{ color: MUTED }}><X size={12} /></button>
                </span>
            ))}
            <input type="time" aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} disabled={disabled}
                className="h-8 rounded-lg border px-2 text-sm disabled:opacity-50" style={inputStyle} />
            <button type="button" onClick={add} disabled={disabled} className="flex items-center gap-1 text-xs font-medium disabled:opacity-50" style={{ color: INK }}>
                <Plus size={13} /> Add
            </button>
        </div>
    )
}

function OptionalTime({ value, onChange, label, help }: { value: string | null; onChange: (v: string | null) => void; label: string; help: string }) {
    return (
        <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                <label className="flex items-center gap-2">
                    <input type="checkbox" checked={value !== null} onChange={e => onChange(e.target.checked ? (value ?? '17:00') : null)} style={{ accentColor: GOLD }} />
                    {label}
                </label>
                <input type="time" aria-label={`${label} time`} value={value ?? ''} disabled={value === null} onChange={e => onChange(e.target.value || null)}
                    className="h-8 rounded-lg border px-2 text-sm disabled:opacity-40" style={inputStyle} />
            </div>
            <span className="pl-6 text-xs" style={{ color: MUTED }}>{help}</span>
        </div>
    )
}

export interface PreviewAvailability {
    id: string
    availability_data: any
}

/**
 * Booking settings → Scheduling: how start times are offered (open times
 * with smart scheduling, or set times), day rules, limits, rest, and a live
 * preview of what a client would see.
 */
export function SchedulingSettings({ value, onChange, growth, saved, services, availabilities, timezone, onUpgrade }: {
    value: SchedulingSettings
    onChange: (s: SchedulingSettings) => void
    growth: boolean
    saved: SchedulingSettings | null
    services: (BookableService & { availability?: string | null })[]
    availabilities: PreviewAvailability[]
    timezone: string
    onUpgrade: () => void
}) {
    const set = (patch: Partial<SchedulingSettings>) => onChange({ ...value, ...patch })
    const problem = schedulingProblem(value, saved, growth)
    const options = useMemo(() => bookableOptions(services), [services])
    const gap = resolveGap(value, services)
    const gapKey = (g: GapSetting) => (g.kind === 'option' ? `option:${g.serviceId}:${g.sizeId ?? ''}:${g.lengthId ?? ''}` : g.kind === 'minutes' ? 'minutes' : 'auto')
    const growthOnly = (fn: () => void) => () => (growth ? fn() : onUpgrade())

    return (
        <div className="flex flex-col gap-6" data-testid="scheduling-settings">
            {/* Start times */}
            <div className="flex flex-col gap-3">
                <Heading>Start times</Heading>
                <div className="grid gap-2" role="radiogroup" aria-label="Start times">
                    {([
                        { mode: 'open', label: 'Open times', help: 'Start times on an interval you choose. Smart scheduling hides the ones that would waste your day.' },
                        { mode: 'fixed', label: 'Set start times', help: 'Only the exact times you pick, e.g. 9:00 AM and 1:00 PM.' },
                    ] as const).map(m => {
                        const on = value.mode === m.mode
                        return (
                            <button key={m.mode} type="button" role="radio" aria-checked={on} onClick={() => set({ mode: m.mode })}
                                className="flex items-start gap-3 rounded-xl p-3 text-left" style={{ border: `${on ? 2 : 1}px solid ${on ? INK : LINE}`, background: '#fff' }}>
                                <span aria-hidden className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full" style={{ border: `1.5px solid ${on ? INK : '#B8AFA6'}` }}>
                                    {on && <span className="h-2 w-2 rounded-full" style={{ background: INK }} />}
                                </span>
                                <span>
                                    <span className="block text-sm font-medium" style={{ color: INK }}>{m.label}</span>
                                    <span className="block text-xs" style={{ color: MUTED }}>{m.help}</span>
                                </span>
                            </button>
                        )
                    })}
                </div>

                {value.mode === 'open' ? (
                    <div className="flex flex-col gap-4 rounded-xl p-4" style={{ background: SOFT }}>
                        <label className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                            Time between start times
                            <select aria-label="Time between start times" value={STEPS.includes(value.stepMinutes) ? value.stepMinutes : 'custom'}
                                onChange={e => set({ stepMinutes: e.target.value === 'custom' ? value.stepMinutes : Number(e.target.value) })}
                                className="h-8 rounded-lg border px-2 text-sm" style={inputStyle}>
                                {STEPS.map(m => <option key={m} value={m}>{durationLabel(m)}</option>)}
                                <option value="custom">Custom…</option>
                            </select>
                            {!STEPS.includes(value.stepMinutes) && (
                                <span className="flex items-center gap-1">
                                    <input type="number" min={5} max={240} aria-label="Custom minutes between start times" value={value.stepMinutes}
                                        onChange={e => set({ stepMinutes: Math.min(240, Math.max(5, Number(e.target.value) || 15)) })}
                                        className="h-8 w-16 rounded-lg border px-2 text-center text-sm" style={inputStyle} />
                                    minutes
                                </span>
                            )}
                        </label>

                        <div className="flex flex-col gap-2">
                            <label className="flex items-start gap-2 text-sm font-medium" style={{ color: INK }}>
                                <input type="checkbox" className="mt-1" checked={value.smart} onChange={e => set({ smart: e.target.checked })} style={{ accentColor: GOLD }} />
                                <span>
                                    Smart scheduling
                                    <span className="block text-xs font-normal" style={{ color: MUTED }}>
                                        Hides start times that would leave a gap too small to book, and packs appointments together when a gap can’t be avoided.
                                    </span>
                                </span>
                            </label>
                            {value.smart && (
                                <div className="flex flex-col gap-1 pl-6">
                                    <label className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                                        Don’t leave gaps smaller than
                                        <select aria-label="Smallest gap worth keeping" value={gapKey(value.gap)}
                                            onChange={e => {
                                                const v = e.target.value
                                                if (v === 'auto') set({ gap: { kind: 'auto' } })
                                                else if (v === 'minutes') set({ gap: { kind: 'minutes', minutes: gap.minutes } })
                                                else {
                                                    const [, serviceId, sizeId, lengthId] = v.split(':')
                                                    set({ gap: { kind: 'option', serviceId, sizeId: sizeId || null, lengthId: lengthId || null } })
                                                }
                                            }}
                                            className="h-8 max-w-full rounded-lg border px-2 text-sm" style={inputStyle}>
                                            <option value="auto">Your shortest option ({options[0] ? `${options[0].label}, ${durationLabel(options[0].minutes)}` : 'none yet'})</option>
                                            {options.map(o => (
                                                <option key={`${o.serviceId}:${o.sizeId}:${o.lengthId}`} value={`option:${o.serviceId}:${o.sizeId ?? ''}:${o.lengthId ?? ''}`}>
                                                    {o.label}, {durationLabel(o.minutes)}
                                                </option>
                                            ))}
                                            <option value="minutes">A set amount…</option>
                                        </select>
                                        {value.gap.kind === 'minutes' && (
                                            <span className="flex items-center gap-1">
                                                <input type="number" min={0} max={24} aria-label="Gap hours" value={Math.floor(value.gap.minutes / 60)}
                                                    onChange={e => set({ gap: { kind: 'minutes', minutes: Math.max(0, Number(e.target.value) || 0) * 60 + ((value.gap as any).minutes % 60) } })}
                                                    className="h-8 w-14 rounded-lg border px-2 text-center text-sm" style={inputStyle} />h
                                                <input type="number" min={0} max={59} step={5} aria-label="Gap minutes" value={value.gap.minutes % 60}
                                                    onChange={e => set({ gap: { kind: 'minutes', minutes: Math.floor((value.gap as any).minutes / 60) * 60 + Math.min(59, Math.max(0, Number(e.target.value) || 0)) } })}
                                                    className="h-8 w-14 rounded-lg border px-2 text-center text-sm" style={inputStyle} />m
                                            </span>
                                        )}
                                    </label>
                                    {gap.fellBack && <p className="text-xs" style={{ color: '#C83737' }}>That service or size is no longer offered, so your shortest option is used.</p>}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Heading>Always offer these times {!growth && <GrowthBadge />}</Heading>
                            <p className="text-xs" style={{ color: MUTED }}>Shown whenever the style fits and the day isn’t full, even if smart scheduling would hide them.</p>
                            {growth || value.alwaysOffer.length
                                ? <TimeChips label="Always offer time" value={value.alwaysOffer} onChange={alwaysOffer => (growth ? set({ alwaysOffer }) : alwaysOffer.length < value.alwaysOffer.length ? set({ alwaysOffer }) : onUpgrade())} />
                                : <button type="button" onClick={onUpgrade} className="self-start text-xs font-medium underline" style={{ color: GOLD }}>Pin start times with Growth</button>}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2 rounded-xl p-4" style={{ background: SOFT }}>
                        <p className="text-sm" style={{ color: INK }}>Clients can only start at:</p>
                        <TimeChips label="Set start time" value={value.fixedTimes} onChange={fixedTimes => set({ fixedTimes })} />
                    </div>
                )}
            </div>

            {/* Day rules */}
            <div className="flex flex-col gap-3">
                <Heading>Day rules</Heading>
                <OptionalTime label="Finish by" value={value.finishBy} onChange={finishBy => set({ finishBy })}
                    help="No appointment ends after this, whatever its size and length." />
                <OptionalTime label="Last start time" value={value.lastStart} onChange={lastStart => set({ lastStart })}
                    help="Nothing starts after this, even if it would fit." />
                <div className="flex flex-col gap-1">
                    <p className="text-sm" style={{ color: INK }}>Most appointments</p>
                    <div className="flex flex-wrap gap-3">
                        {(['day', 'week', 'month'] as const).map(k => (
                            <label key={k} className="flex items-center gap-1.5 text-sm" style={{ color: INK }}>
                                <input type="number" min={1} max={500} placeholder="No limit" aria-label={`Most appointments per ${k}`} value={value.limits[k] ?? ''}
                                    onChange={e => set({ limits: { ...value.limits, [k]: e.target.value === '' ? null : Math.max(1, Math.min(500, Number(e.target.value) || 1)) } })}
                                    className="h-8 w-24 rounded-lg border px-2 text-sm" style={inputStyle} />
                                per {k}
                            </label>
                        ))}
                    </div>
                    <p className="text-xs" style={{ color: MUTED }}>Counts every appointment, including the ones you add yourself. Weeks run Monday to Sunday.</p>
                </div>
            </div>

            {/* Long-style rules */}
            <div className="flex flex-col gap-2">
                <Heading>Long-style rules {!growth && <GrowthBadge />}</Heading>
                <p className="text-xs" style={{ color: MUTED }}>Limit when long appointments can start, by how long they run (any service, size or length).</p>
                {value.longRules.map((r, i) => (
                    <div key={i} className="flex flex-col gap-2 rounded-xl p-3" style={{ background: SOFT }}>
                        <div className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                            Over
                            <input type="number" min={0.5} max={24} step={0.5} aria-label={`Long-style rule ${i + 1} hours`} value={r.overMinutes / 60}
                                onChange={e => set({ longRules: value.longRules.map((x, j) => (j === i ? { ...x, overMinutes: Math.max(30, Math.round((Number(e.target.value) || 1) * 60)) } : x)) })}
                                className="h-8 w-16 rounded-lg border px-2 text-center text-sm" style={inputStyle} />
                            hours can only start at:
                            <button type="button" aria-label={`Remove long-style rule ${i + 1}`} className="ml-auto" style={{ color: MUTED }}
                                onClick={() => set({ longRules: value.longRules.filter((_, j) => j !== i) })}><X size={14} /></button>
                        </div>
                        <TimeChips label={`Long-style rule ${i + 1} start time`} value={r.startTimes}
                            onChange={startTimes => set({ longRules: value.longRules.map((x, j) => (j === i ? { ...x, startTimes } : x)) })} />
                        {r.startTimes.length === 0 && <p className="text-xs" style={{ color: '#C83737' }}>Add at least one start time, or remove this rule.</p>}
                    </div>
                ))}
                {value.longRules.length < 5 && (
                    <button type="button" className="flex items-center gap-1 self-start text-xs font-medium" style={{ color: INK }}
                        onClick={growthOnly(() => set({ longRules: [...value.longRules, { overMinutes: 300, startTimes: ['09:00', '10:00'] }] }))}>
                        <Plus size={13} /> Add a rule {!growth && <GrowthBadge />}
                    </button>
                )}
            </div>

            {/* Rest */}
            <div className="flex flex-col gap-2">
                <Heading>Rest after appointments</Heading>
                <label className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                    By default, rest
                    <select aria-label="Default rest after appointments" value={value.restMinutes} onChange={e => set({ restMinutes: Number(e.target.value) })}
                        className="h-8 rounded-lg border px-2 text-sm" style={inputStyle}>
                        {[0, 5, 10, 15, 20, 30, 45, 60, 90, 120].map(m => <option key={m} value={m}>{m ? durationLabel(m) : 'no time'}</option>)}
                    </select>
                    after each appointment
                </label>
                <p className="text-xs" style={{ color: MUTED }}>Set a different rest on any service, or change it for one appointment from the Day Timeline. Breaks are set in Availability.</p>
            </div>

            {problem && <p role="alert" className="text-sm" style={{ color: '#C83737' }}>{problem}</p>}

            <SchedulePreview value={value} services={services} availabilities={availabilities} timezone={timezone} />
        </div>
    )
}

/** What a client would see on a day, with pretend bookings to see how it changes. */
function SchedulePreview({ value, services, availabilities, timezone }: {
    value: SchedulingSettings
    services: (BookableService & { availability?: string | null })[]
    availabilities: PreviewAvailability[]
    timezone: string
}) {
    const options = useMemo(() => bookableOptions(services), [services])
    const [optionIndex, setOptionIndex] = useState(0)
    const [date, setDate] = useState(() => DateTime.now().setZone(timezone).plus({ days: 1 }).toISODate()!)
    const [pretend, setPretend] = useState<{ start: number; end: number; label: string }[]>([])
    const option = options[Math.min(optionIndex, options.length - 1)]
    const service = services.find(s => s.id === option?.serviceId)
    const schedule = availabilities.find(a => a.id === service?.availability)?.availability_data

    const day = DateTime.fromISO(date, { zone: timezone })
    const times = useMemo(() => {
        if (!option || !schedule || !day.isValid) return []
        return startTimes({
            schedule,
            busy: pretend.map(p => ({ start: p.start, end: p.end })),
            from: day.startOf('day').toMillis(),
            to: day.endOf('day').toMillis(),
            tz: timezone,
            durationMinutes: option.minutes,
            notBefore: 0,
            rules: slotRules(value, { services, restAfterMinutes: restFor(value, service) }),
        })
    }, [option, schedule, day, pretend, value, services, service, timezone])

    if (!options.length) return null
    const fmt = (t: number) => DateTime.fromMillis(t, { zone: timezone }).toFormat('h:mm a')

    return (
        <div className="flex flex-col gap-3 rounded-xl p-4" style={{ border: `1px solid ${LINE}`, background: '#fff' }} data-testid="schedule-preview">
            <Heading>Preview</Heading>
            <div className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                <select aria-label="Preview service" value={optionIndex} onChange={e => setOptionIndex(Number(e.target.value))}
                    className="h-8 max-w-full rounded-lg border px-2 text-sm" style={inputStyle}>
                    {options.map((o, i) => <option key={i} value={i}>{o.label}, {durationLabel(o.minutes)}</option>)}
                </select>
                on
                <input type="date" aria-label="Preview date" value={date} onChange={e => { setDate(e.target.value); setPretend([]) }}
                    className="h-8 rounded-lg border px-2 text-sm" style={inputStyle} />
            </div>
            {!schedule ? (
                <p className="text-sm" style={{ color: MUTED }}>This service has no availability attached.</p>
            ) : (
                <>
                    <p className="text-xs" style={{ color: MUTED }}>
                        Clients would see these times. Tap one to pretend it’s booked and see what’s left. Your real appointments aren’t included.
                    </p>
                    <div className="flex flex-wrap gap-2" data-testid="preview-times">
                        {times.length ? times.map(t => (
                            <button key={t} type="button" onClick={() => setPretend(p => [...p, { start: t, end: t + (option.minutes + restFor(value, service)) * 60_000, label: `${fmt(t)} ${option.label}` }])}
                                className="rounded-lg px-3 py-1.5 text-sm font-medium" style={{ border: `1px solid ${LINE}`, color: INK, background: SOFT }}>
                                {fmt(t)}
                            </button>
                        )) : <p className="text-sm" style={{ color: MUTED }}>No times: closed, full, or this style doesn’t fit.</p>}
                    </div>
                    {pretend.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: MUTED }}>
                            Pretend bookings:
                            {pretend.map((p, i) => <span key={i} className="rounded-full px-2 py-0.5" style={{ background: '#F3EFE8', color: INK }}>{p.label}</span>)}
                            <button type="button" onClick={() => setPretend([])} className="flex items-center gap-1 font-medium" style={{ color: INK }}><RotateCcw size={12} /> Clear</button>
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
