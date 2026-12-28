'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Loader2, Lock } from 'lucide-react'
import { BRAND, SERIF } from '@/features/welcomeSetup/components/shared'
import { DEFAULT_BOOKING_THEME, type BookingTheme } from '@/features/automatedBooking/types/theme'
import { BookingStepper } from '@/features/automatedBooking/components/BookingStepper'
import { canUseStepStyle, STEP_STYLE_META, STEP_STYLES, type StepStyle } from '@/features/automatedBooking/stepStyles'
import { useUpgrade } from '@/features/billing/components/UpgradeDialog'
import { saveStepStyleAction } from '../server/actions'

const SAMPLE_STEPS = ['Service', 'Date & Time', 'Contact', 'Deposit']

/** Booking page → Step style: four looks for the steps, each shown live in the page's colors. */
export function StepStylePicker({ initial, plan, theme }: { initial: StepStyle; plan: 'STARTER' | 'GROWTH'; theme: BookingTheme | null }) {
    const [style, setStyle] = useState<StepStyle>(initial)
    const [saving, setSaving] = useState<StepStyle | null>(null)
    const { openUpgrade } = useUpgrade()
    const t = { ...DEFAULT_BOOKING_THEME, ...(theme ?? {}) }
    const vars = {
        '--t-bg': t.backgroundColor, '--t-card': t.cardColor, '--t-border': t.borderColor, '--t-primary': t.primaryColor,
        '--t-primary-text': t.primaryTextColor, '--t-text': t.textColor, '--t-muted': t.mutedColor, '--t-font': `'${t.fontFamily}', Georgia, serif`,
    } as React.CSSProperties

    async function pick(next: StepStyle) {
        if (next === style) return
        // The style the page already has stays open, whatever the plan (kept silently).
        if (!canUseStepStyle(next, plan, style)) { openUpgrade(); return }
        setSaving(next)
        const r = await saveStepStyleAction(next)
        setSaving(null)
        if (!r.ok) { toast.error(r.error); return }
        setStyle(next)
        toast.success('Saved. Your booking page shows it now.')
    }

    return (
        <section className="flex flex-col gap-3">
            <div>
                <h2 className="text-lg" style={{ fontFamily: SERIF, color: BRAND.ink }}>Step style</h2>
                <p className="text-xs" style={{ color: BRAND.warm }}>How clients see where they are while booking.</p>
            </div>
            <div className="grid gap-3" role="radiogroup" aria-label="Step style">
                {STEP_STYLES.map(s => {
                    const meta = STEP_STYLE_META[s]
                    const locked = !canUseStepStyle(s, plan, style)
                    const on = s === style
                    return (
                        <button key={s} type="button" role="radio" aria-checked={on} onClick={() => pick(s)} disabled={!!saving}
                            className="flex flex-col gap-3 rounded-2xl p-4 text-left transition-shadow hover:shadow-md disabled:opacity-70"
                            style={{ backgroundColor: '#FFFFFF', border: `${on ? 2 : 1}px solid ${on ? BRAND.ink : BRAND.border}` }}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: BRAND.ink }}>
                                        {meta.name}
                                        {locked && <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide" style={{ backgroundColor: '#FDECEC', color: '#C83737' }}><Lock size={9} /> Growth</span>}
                                    </p>
                                    <p className="mt-0.5 text-xs" style={{ color: BRAND.warm }}>{meta.description}</p>
                                </div>
                                {saving === s ? <Loader2 size={16} className="mt-0.5 animate-spin" /> : on ? <Check size={16} className="mt-0.5" /> : null}
                            </div>
                            <div className="pointer-events-none rounded-xl p-4 pb-0" style={{ ...vars, backgroundColor: t.backgroundColor, border: `1px solid ${BRAND.border}` }} aria-hidden>
                                <BookingStepper steps={SAMPLE_STEPS} activeStep={1} variant={s} />
                            </div>
                        </button>
                    )
                })}
            </div>
        </section>
    )
}
