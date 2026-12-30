'use client'

import { Lock, Plus, X } from 'lucide-react'
import { policyLines, PRESETS, presetPolicy, refundPolicySaveProblem, type PolicyPreset, type RefundPolicy } from '../policy'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const GOLD = '#C9974A'
const SOFT = '#FAF7F2'

const inputStyle = { borderColor: LINE, color: INK, backgroundColor: SOFT } as const

function GrowthBadge() {
    return (
        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]" style={{ backgroundColor: 'rgba(201,151,74,0.1)', color: GOLD }}>
            <Lock size={10} />Growth
        </span>
    )
}

function Radio({ on }: { on: boolean }) {
    return (
        <span aria-hidden className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full" style={{ border: `1.5px solid ${on ? INK : '#B8AFA6'}` }}>
            {on && <span className="h-2 w-2 rounded-full" style={{ background: INK }} />}
        </span>
    )
}

/** Hours as "N days" when whole days, else hours — for the window editor. */
function splitHours(h: number): { value: number; unit: 'hours' | 'days' } {
    return h % 24 === 0 ? { value: h / 24, unit: 'days' } : { value: h, unit: 'hours' }
}

/**
 * Booking settings → Refunds & cancellations. `value` null = the business
 * refunds by hand (no automatic refunds). Growth options show a lock on
 * Starter and open the upgrade dialog; a policy already saved with them keeps
 * working until it's changed (the silent keep rule).
 */
export function RefundPolicySettings({ value, onChange, growth, saved, depositCents, onUpgrade }: {
    value: RefundPolicy | null
    onChange: (p: RefundPolicy | null) => void
    growth: boolean
    /** The policy saved now (Growth options in it stay usable on Starter while unchanged). */
    saved: RefundPolicy | null
    /** A sample deposit for the preview, or null without deposits. */
    depositCents: number | null
    onUpgrade: () => void
}) {
    const problem = refundPolicySaveProblem(value, saved, growth)

    const pick = (id: PolicyPreset | 'manual') => {
        if (id === 'manual') return onChange(null)
        const preset = PRESETS.find(p => p.id === id)!
        if (preset.growth && !growth) return onUpgrade()
        onChange({ ...presetPolicy(id), notes: value?.notes ?? '' })
    }
    // Any edit makes it a custom policy.
    const edit = (patch: Partial<RefundPolicy>) => value && onChange({ ...value, ...patch, preset: 'custom' })
    const needsGrowth = (fn: () => void) => () => (growth ? fn() : onUpgrade())

    const setTier = (i: number, hours: number, percent: number) => {
        const tiers = value!.tiers.map((t, j) => (j === i ? { hours, percent } : t))
        edit({ tiers })
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="grid gap-2" role="radiogroup" aria-label="Refund policy">
                {[{ id: 'manual' as const, name: 'Decide each time', summary: 'No automatic refunds. Refund from the appointment when you choose.', growth: false }, ...PRESETS].map(p => {
                    const on = p.id === 'manual' ? !value : value?.preset === p.id
                    return (
                        <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => pick(p.id)}
                            className="flex items-start gap-3 rounded-xl p-3 text-left" style={{ border: `${on ? 2 : 1}px solid ${on ? INK : LINE}`, background: '#fff' }}>
                            <Radio on={on} />
                            <span className="flex-1">
                                <span className="flex items-center gap-2 text-sm font-medium" style={{ color: INK }}>{p.name}{p.growth && !growth && <GrowthBadge />}</span>
                                <span className="block text-xs" style={{ color: MUTED }}>{p.summary}</span>
                            </span>
                        </button>
                    )
                })}
                {value?.preset === 'custom' && (
                    <div className="flex items-start gap-3 rounded-xl p-3" style={{ border: `2px solid ${INK}`, background: '#fff' }} role="radio" aria-checked>
                        <Radio on />
                        <span>
                            <span className="block text-sm font-medium" style={{ color: INK }}>Custom</span>
                            <span className="block text-xs" style={{ color: MUTED }}>Your own rules, set below.</span>
                        </span>
                    </div>
                )}
            </div>

            {value && (
                <div className="flex flex-col gap-5 rounded-xl p-4" style={{ background: SOFT }} data-testid="refund-policy-editor">
                    {/* Windows */}
                    <div className="flex flex-col gap-2">
                        <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>When the client cancels</p>
                        {value.tiers.length === 0 && <p className="text-sm" style={{ color: INK }}>Nothing is refunded.</p>}
                        {value.tiers.map((t, i) => {
                            const { value: n, unit } = splitHours(t.hours)
                            return (
                                <div key={i} className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                                    <span>At least</span>
                                    <input type="number" min={1} aria-label={`Window ${i + 1} notice`} value={n}
                                        onChange={e => setTier(i, Math.max(1, Number(e.target.value) || 1) * (unit === 'days' ? 24 : 1), t.percent)}
                                        className="w-16 rounded-lg border px-2 py-1 text-center" style={inputStyle} />
                                    <select aria-label={`Window ${i + 1} unit`} value={unit} onChange={e => setTier(i, n * (e.target.value === 'days' ? 24 : 1), t.percent)}
                                        className="rounded-lg border px-2 py-1" style={inputStyle}>
                                        <option value="hours">hours</option>
                                        <option value="days">days</option>
                                    </select>
                                    <span>before:</span>
                                    <input type="number" min={1} max={100} aria-label={`Window ${i + 1} percent`} value={t.percent}
                                        onChange={e => setTier(i, t.hours, Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
                                        className="w-16 rounded-lg border px-2 py-1 text-center" style={inputStyle} />
                                    <span>% back</span>
                                    <button type="button" aria-label={`Remove window ${i + 1}`} onClick={() => edit({ tiers: value.tiers.filter((_, j) => j !== i) })} className="p-1" style={{ color: MUTED }}>
                                        <X size={14} />
                                    </button>
                                </div>
                            )
                        })}
                        {value.tiers.length < 4 && (
                            <button type="button" className="flex items-center gap-1 self-start text-xs font-medium" style={{ color: INK }}
                                onClick={value.tiers.length === 0 ? () => edit({ tiers: [{ hours: 48, percent: 100 }] }) : needsGrowth(() => {
                                    const last = value.tiers[value.tiers.length - 1]
                                    edit({ tiers: [...value.tiers, { hours: Math.max(1, Math.floor(last.hours / 2)), percent: Math.max(1, Math.floor(last.percent / 2)) }] })
                                })}>
                                <Plus size={13} />{value.tiers.length === 0 ? 'Add a refund window' : 'Add another window'}
                                {value.tiers.length > 0 && !growth && <GrowthBadge />}
                            </button>
                        )}
                        {value.tiers.length > 0 && (
                            <p className="text-xs" style={{ color: MUTED }}>
                                Less notice than {splitHours(value.tiers[value.tiers.length - 1].hours).value} {splitHours(value.tiers[value.tiers.length - 1].hours).unit}: nothing back. If you cancel, the client always gets everything back.
                            </p>
                        )}
                    </div>

                    {/* Payout */}
                    {value.tiers.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>Refund as</p>
                            <div className="flex flex-wrap gap-4 text-sm" style={{ color: INK }}>
                                <label className="flex items-center gap-2"><input type="radio" checked={value.payout === 'cash'} onChange={() => edit({ payout: 'cash' })} style={{ accentColor: GOLD }} />Money back to their card</label>
                                <label className="flex items-center gap-2">
                                    <input type="radio" checked={value.payout === 'credit'} onChange={growth ? () => edit({ payout: 'credit' }) : onUpgrade} style={{ accentColor: GOLD }} />
                                    Credit toward a new booking {!growth && <GrowthBadge />}
                                </label>
                            </div>
                            {value.payout === 'credit' && (
                                <label className="flex items-center gap-2 text-sm" style={{ color: INK }}>
                                    Credit can be used for
                                    <input type="number" min={7} max={365} aria-label="Credit days" value={value.creditDays} onChange={e => edit({ creditDays: Math.min(365, Math.max(7, Number(e.target.value) || 60)) })}
                                        className="w-16 rounded-lg border px-2 py-1 text-center" style={inputStyle} />
                                    days
                                </label>
                            )}
                        </div>
                    )}

                    {/* Processing fee kept */}
                    {value.tiers.length > 0 && value.payout === 'cash' && (
                        <div className="flex flex-col gap-2">
                            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>Keep a processing fee {!growth && <GrowthBadge />}</p>
                            <div className="flex flex-wrap items-center gap-3 text-sm" style={{ color: INK }}>
                                <select aria-label="Processing fee" value={value.keepFee.kind}
                                    onChange={e => (growth ? edit({ keepFee: { kind: e.target.value as RefundPolicy['keepFee']['kind'], value: e.target.value === 'flat' ? 300 : e.target.value === 'percent' ? 3 : 0 } }) : onUpgrade())}
                                    className="rounded-lg border px-2 py-1" style={inputStyle}>
                                    <option value="none">Refund in full</option>
                                    <option value="flat">Keep a flat amount</option>
                                    <option value="percent">Keep a percent</option>
                                </select>
                                {value.keepFee.kind === 'flat' && (
                                    <label className="flex items-center gap-1">$
                                        <input type="number" min={0} max={50} step="0.01" aria-label="Fee dollars" value={value.keepFee.value / 100}
                                            onChange={e => edit({ keepFee: { kind: 'flat', value: Math.min(5000, Math.max(0, Math.round(Number(e.target.value) * 100) || 0)) } })}
                                            className="w-20 rounded-lg border px-2 py-1 text-center" style={inputStyle} />
                                    </label>
                                )}
                                {value.keepFee.kind === 'percent' && (
                                    <label className="flex items-center gap-1">
                                        <input type="number" min={0} max={20} aria-label="Fee percent" value={value.keepFee.value}
                                            onChange={e => edit({ keepFee: { kind: 'percent', value: Math.min(20, Math.max(0, Number(e.target.value) || 0)) } })}
                                            className="w-16 rounded-lg border px-2 py-1 text-center" style={inputStyle} />%
                                    </label>
                                )}
                            </div>
                            <p className="text-xs" style={{ color: MUTED }}>Card processing isn’t returned to you when you refund, so you can pass it on (up to $50 or 20%).</p>
                        </div>
                    )}

                    {/* Late cancellation fee */}
                    {value.tiers.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>Late cancellation fee {!growth && <GrowthBadge />}</p>
                            <label className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                                <input type="checkbox" checked={value.lateCancelPercent > 0}
                                    onChange={e => (growth ? edit({ lateCancelPercent: e.target.checked ? 50 : 0 }) : onUpgrade())} style={{ accentColor: GOLD }} />
                                Charge
                                <input type="number" min={1} max={100} aria-label="Late cancellation percent" disabled={!value.lateCancelPercent} value={value.lateCancelPercent || 50}
                                    onChange={e => edit({ lateCancelPercent: Math.min(100, Math.max(1, Number(e.target.value) || 1)) })}
                                    className="w-16 rounded-lg border px-2 py-1 text-center disabled:opacity-50" style={inputStyle} />
                                % of the service price for late cancellations
                            </label>
                            <p className="text-xs" style={{ color: MUTED }}>Clients agree to it and their card is saved securely when they book, even without a deposit. It’s charged automatically when they cancel late.</p>
                        </div>
                    )}

                    {/* Reschedules */}
                    <div className="flex flex-col gap-2">
                        <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>Rescheduling</p>
                        <div className="flex flex-wrap items-center gap-2 text-sm" style={{ color: INK }}>
                            Up to
                            <input type="number" min={0} max={10} aria-label="Reschedules allowed" value={value.reschedules.max}
                                onChange={e => edit({ reschedules: { ...value.reschedules, max: Math.min(10, Math.max(0, Number(e.target.value) || 0)) } })}
                                className="w-14 rounded-lg border px-2 py-1 text-center" style={inputStyle} />
                            times, at least
                            <input type="number" min={0} max={30} aria-label="Reschedule notice days" value={Math.ceil(value.reschedules.minHours / 24)}
                                onChange={e => edit({ reschedules: { ...value.reschedules, minHours: Math.min(30, Math.max(0, Number(e.target.value) || 0)) * 24 } })}
                                className="w-14 rounded-lg border px-2 py-1 text-center" style={inputStyle} />
                            days before. The deposit moves with the booking.
                        </div>
                    </div>

                    {/* Notes */}
                    <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>Anything else clients should know</span>
                        <textarea rows={3} maxLength={1000} value={value.notes} onChange={e => onChange({ ...value, notes: e.target.value })}
                            placeholder="e.g. Emergencies? Message me and I’ll work with you."
                            className="w-full resize-none rounded-xl border px-3 py-2 text-sm" style={inputStyle} />
                    </label>

                    {problem ? (
                        <p role="alert" className="text-xs" style={{ color: '#C83737' }}>{problem}</p>
                    ) : (
                        <div className="rounded-lg px-3 py-2 text-xs" style={{ background: '#fff', border: `1px solid ${LINE}`, color: INK }} data-testid="refund-policy-preview">
                            <p className="mb-1 font-semibold" style={{ color: MUTED }}>Clients see</p>
                            <ul className="flex list-disc flex-col gap-0.5 pl-4">
                                {policyLines(value, depositCents).map((l, i) => <li key={i}>{l}</li>)}
                                {value.notes.trim() && <li>{value.notes.trim()}</li>}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

