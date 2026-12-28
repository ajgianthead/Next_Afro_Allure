'use client'

import React from 'react'
import { CalendarDays, Check, CreditCard, Scissors, UserRound } from 'lucide-react'
import type { StepStyle } from '../stepStyles'
import './stepper.css'

/** An icon for each booking step, by its label. */
function StepIcon({ label, size = 14 }: { label: string; size?: number }) {
    const l = label.toLowerCase()
    const Icon = l.includes('date') || l.includes('time') ? CalendarDays : l.includes('contact') ? UserRound : l.includes('deposit') || l.includes('pay') ? CreditCard : Scissors
    return <Icon size={size} aria-hidden />
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Where the client is in booking. Four looks (Booking page → Step style); the colors come from the booking theme. */
export function BookingStepper({ steps, activeStep, variant = 'classic' }: { steps: string[]; activeStep: number; variant?: StepStyle }) {
    if (variant === 'progress') return <ProgressStepper steps={steps} activeStep={activeStep} />
    if (variant === 'pills') return <PillStepper steps={steps} activeStep={activeStep} />
    if (variant === 'editorial') return <EditorialStepper steps={steps} activeStep={activeStep} />
    return <ClassicStepper steps={steps} activeStep={activeStep} />
}

function ClassicStepper({ steps, activeStep }: { steps: string[]; activeStep: number }) {
    return (
        <div className="flex items-start w-full mb-6">
            {steps.map((label, i) => (
                <React.Fragment key={label}>
                    <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0" aria-current={i === activeStep ? 'step' : undefined}>
                        <div
                            className="flex items-center justify-center shrink-0 transition-colors"
                            style={{
                                width: 28, height: 28, borderRadius: '50%',
                                backgroundColor: i <= activeStep ? 'var(--t-primary)' : 'var(--t-border)',
                                color: i <= activeStep ? 'var(--t-primary-text)' : 'var(--t-muted)',
                                fontSize: 12, fontWeight: 600,
                            }}
                        >
                            {i < activeStep ? <Check size={13} strokeWidth={2.5} /> : i + 1}
                        </div>
                        <span
                            className="text-center leading-tight truncate w-full px-1"
                            style={{
                                fontSize: 10,
                                color: i === activeStep ? 'var(--t-text)' : 'var(--t-muted)',
                            }}
                        >
                            {label}
                        </span>
                    </div>
                    {i < steps.length - 1 && (
                        <div
                            className="shrink-0 mt-3.5"
                            style={{
                                height: 1, flex: 1,
                                backgroundColor: i < activeStep ? 'var(--t-primary)' : 'var(--t-border)',
                            }}
                        />
                    )}
                </React.Fragment>
            ))}
        </div>
    )
}

/** A thin bar that fills, with the step's name and "Step 2 of 4". */
function ProgressStepper({ steps, activeStep }: { steps: string[]; activeStep: number }) {
    const n = Math.max(steps.length, 1)
    return (
        <div className="mb-7 w-full">
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
                <span className="text-[15px] font-semibold" style={{ color: 'var(--t-text)', fontFamily: 'var(--t-font)' }}>{steps[activeStep]}</span>
                <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--t-muted)' }}>Step {activeStep + 1} of {n}</span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--t-border)' }}
                role="progressbar" aria-valuemin={1} aria-valuemax={n} aria-valuenow={activeStep + 1} aria-label="Booking progress">
                <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-[cubic-bezier(.22,1,.36,1)]"
                    style={{ width: `${((activeStep + 1) / n) * 100}%`, backgroundColor: 'var(--t-primary)' }} />
            </div>
            <div className="mt-2 hidden justify-between sm:flex">
                {steps.map((label, i) => (
                    <span key={label} className="text-[11px]" style={{ color: i <= activeStep ? 'var(--t-text)' : 'var(--t-muted)', fontWeight: i === activeStep ? 600 : 400 }}>{label}</span>
                ))}
            </div>
        </div>
    )
}

/** Rounded tabs with icons in a track; the active pill glides between them. */
function PillStepper({ steps, activeStep }: { steps: string[]; activeStep: number }) {
    const n = Math.max(steps.length, 1)
    return (
        <div className="mb-7 w-full">
            <div className="relative grid rounded-full p-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, backgroundColor: 'var(--t-card)', border: '1px solid var(--t-border)' }}>
                <span aria-hidden className="absolute bottom-1 top-1 rounded-full shadow-sm transition-[left] duration-500 ease-[cubic-bezier(.22,1,.36,1)]"
                    style={{ left: `calc(${(activeStep / n) * 100}% + 4px)`, width: `calc(${100 / n}% - 8px)`, backgroundColor: 'var(--t-primary)' }} />
                {steps.map((label, i) => (
                    <span key={label} aria-current={i === activeStep ? 'step' : undefined}
                        className="relative z-10 flex min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-semibold transition-colors duration-300"
                        style={{ color: i === activeStep ? 'var(--t-primary-text)' : i < activeStep ? 'var(--t-text)' : 'var(--t-muted)' }}>
                        {i < activeStep ? <Check size={13} strokeWidth={2.5} aria-hidden /> : <StepIcon label={label} size={13} />}
                        <span className={i === activeStep ? 'truncate' : 'hidden truncate sm:inline'}>{label}</span>
                    </span>
                ))}
            </div>
        </div>
    )
}

/** A large "02 / 04" with the step's name and an underline that grows across the steps. */
function EditorialStepper({ steps, activeStep }: { steps: string[]; activeStep: number }) {
    const n = Math.max(steps.length, 1)
    return (
        <div className="mb-8 w-full">
            <div className="flex items-end justify-between gap-4">
                <div className="flex items-baseline gap-3" aria-live="polite">
                    <span key={activeStep} className="aa-step-number text-5xl leading-none sm:text-6xl" style={{ fontFamily: 'var(--t-font)', color: 'var(--t-primary)' }}>{pad(activeStep + 1)}</span>
                    <span className="text-sm" style={{ color: 'var(--t-muted)' }}>/ {pad(n)}</span>
                </div>
                <span className="pb-1 text-right text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--t-text)' }}>{steps[activeStep]}</span>
            </div>
            <div className="relative mt-4 h-px w-full" style={{ backgroundColor: 'var(--t-border)' }}>
                <div className="absolute -top-px left-0 h-[3px] transition-[width] duration-700 ease-[cubic-bezier(.22,1,.36,1)]" style={{ width: `${((activeStep + 1) / n) * 100}%`, backgroundColor: 'var(--t-text)' }} />
            </div>
            <ol className="mt-3 hidden gap-4 sm:flex">
                {steps.map((label, i) => (
                    <li key={label} className="text-[11px] uppercase tracking-[0.14em]" style={{ color: i === activeStep ? 'var(--t-text)' : 'var(--t-muted)' }}>
                        {pad(i + 1)} {label}
                    </li>
                ))}
            </ol>
        </div>
    )
}

/** How each step's content comes in, matching the step style. */
export const STEP_ENTER_CLASS: Record<StepStyle, string> = {
    classic: '',
    progress: 'aa-step-slide',
    pills: 'aa-step-fade',
    editorial: 'aa-step-rise',
}
