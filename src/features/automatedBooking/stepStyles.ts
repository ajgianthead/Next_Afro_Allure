// How the booking page's steps (Service, Date & Time, Contact, Deposit) look.
// Pure: shared by the booking page, its settings screen and the save action.

export const STEP_STYLES = ['classic', 'progress', 'pills', 'editorial'] as const
export type StepStyle = typeof STEP_STYLES[number]

export const STEP_STYLE_META: Record<StepStyle, { name: string; description: string; growth: boolean }> = {
    classic: { name: 'Classic', description: 'Numbered circles joined by a line.', growth: false },
    progress: { name: 'Progress bar', description: 'A thin bar that fills as they go, with “Step 2 of 4”. Steps slide in.', growth: false },
    pills: { name: 'Pills', description: 'Rounded tabs with an icon each; the active one glides between them. Steps fade in.', growth: true },
    editorial: { name: 'Editorial', description: 'Large numbers like a magazine, “02 / 04”, with a growing underline. Steps rise into place.', growth: true },
}

export const isStepStyle = (v: unknown): v is StepStyle => (STEP_STYLES as readonly unknown[]).includes(v)
export const stepStyleOf = (v: unknown): StepStyle => (isStepStyle(v) ? v : 'classic')

/**
 * Whether a business may save this style: every plan gets Classic and
 * Progress bar; Pills and Editorial need Growth, except the style it already
 * has (kept, silently, after a Growth plan ends).
 */
export function canUseStepStyle(style: StepStyle, plan: 'STARTER' | 'GROWTH', current: StepStyle): boolean {
    return plan === 'GROWTH' || !STEP_STYLE_META[style].growth || style === current
}
