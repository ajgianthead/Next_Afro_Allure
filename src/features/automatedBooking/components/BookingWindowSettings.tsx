'use client'

import { DateTime } from 'luxon'
import { bookingWindowProblem, releaseSentence, windowState, type BookingWindow } from '../bookingWindow'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'

const ordinal = (n: number) => `${n}${[, 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n % 100 / 10) === 1 ? 0 : n % 10] ?? 'th'}`
const timeLabel = (t: string) => DateTime.fromFormat(t, 'HH:mm').toFormat('h:mm a').replace(':00', '')

/**
 * Booking settings → When clients can book. `rolling` is the existing
 * book-ahead field (rendered by the page as `rollingField`).
 */
export function BookingWindowSettings({ value, onChange, bookAhead, timezone, rollingField }: {
    value: BookingWindow
    onChange: (w: BookingWindow) => void
    /** The rolling book-ahead value, e.g. "1 month", for the preview. */
    bookAhead: string
    timezone: string
    rollingField: React.ReactNode
}) {
    const now = DateTime.now().setZone(timezone)
    const state = windowState(value, bookAhead, now)
    const problem = bookingWindowProblem(value, now.toISODate()!)
    const modes: { mode: BookingWindow['mode']; label: string; help: string }[] = [
        { mode: 'rolling', label: 'Rolling', help: 'Clients can always book a set time ahead, e.g. up to 1 month from today.' },
        { mode: 'monthly', label: 'Open a month at a time', help: 'Release next month’s dates on a set day, e.g. on the 15th at 9 AM.' },
        { mode: 'until', label: 'Open through a date', help: 'Clients can book up to a date you choose. Move it whenever you’re ready.' },
    ]
    const pick = (mode: BookingWindow['mode']) => {
        if (mode === value.mode) return
        if (mode === 'monthly') onChange({ mode, day: 15, time: '09:00', months: 1 })
        else if (mode === 'until') onChange({ mode, date: now.plus({ months: 1 }).endOf('month').toISODate()! })
        else onChange({ mode: 'rolling' })
    }

    return (
        <div className="flex flex-col gap-3">
            <div className="grid gap-2" role="radiogroup" aria-label="When clients can book">
                {modes.map(m => {
                    const on = value.mode === m.mode
                    return (
                        <button key={m.mode} type="button" role="radio" aria-checked={on} onClick={() => pick(m.mode)}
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

            {value.mode === 'rolling' && <div>{rollingField}</div>}

            {value.mode === 'monthly' && (
                <div className="grid gap-3 rounded-xl p-3 sm:grid-cols-3" style={{ background: '#FAF7F2' }}>
                    <label className="flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                        Release day
                        <select value={value.day} onChange={e => onChange({ ...value, day: Number(e.target.value) })} className="h-10 rounded-lg border px-2 text-sm" style={{ borderColor: LINE, color: INK }}>
                            {Array.from({ length: 28 }, (_, i) => i + 1).map(d => <option key={d} value={d}>{ordinal(d)} of the month</option>)}
                        </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                        Opening time
                        <input type="time" value={value.time} step={900} onChange={e => onChange({ ...value, time: e.target.value || '09:00' })} className="h-10 rounded-lg border px-2 text-sm" style={{ borderColor: LINE, color: INK }} />
                    </label>
                    <label className="flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                        Opens
                        <select value={value.months} onChange={e => onChange({ ...value, months: Number(e.target.value) })} className="h-10 rounded-lg border px-2 text-sm" style={{ borderColor: LINE, color: INK }}>
                            <option value={1}>Next month</option>
                            <option value={2}>The next 2 months</option>
                            <option value={3}>The next 3 months</option>
                        </select>
                    </label>
                </div>
            )}

            {value.mode === 'until' && (
                <label className="flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                    Clients can book through
                    <input type="date" value={value.date} min={now.toISODate()!} onChange={e => onChange({ mode: 'until', date: e.target.value })}
                        className="h-10 max-w-[220px] rounded-lg border px-2 text-sm" style={{ borderColor: LINE, color: INK }} />
                </label>
            )}

            {problem ? (
                <p role="alert" className="text-xs" style={{ color: '#C83737' }}>{problem}</p>
            ) : (
                <p className="rounded-lg px-3 py-2 text-xs" role="status" style={{ background: '#F3EFE8', color: INK }} data-testid="window-preview">
                    {state.lastDay ? <>Right now clients can book through <strong>{state.lastDay.toFormat('cccc, LLLL d')}</strong>.</> : <>Nothing is open for booking right now.</>}
                    {state.nextRelease && <> {releaseSentence(state.nextRelease)} ({value.mode === 'monthly' ? `every month on the ${ordinal(value.day)} at ${timeLabel(value.time)}` : ''}).</>}
                    {' '}Times are in your business’s time zone.
                </p>
            )}
        </div>
    )
}
