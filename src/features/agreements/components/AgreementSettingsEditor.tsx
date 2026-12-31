'use client'

import { Check } from 'lucide-react'
import { DEFAULT_PRICE_CHANGE_TEXT, type AgreementSettings } from '../agreements'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const GOLD = '#C9974A'
const SOFT = '#FAF7F2'

function Fixed({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex items-start gap-2 text-sm" style={{ color: INK }}>
            <Check size={14} className="mt-0.5 flex-none" style={{ color: GOLD }} />
            <span>{children}</span>
        </div>
    )
}

function Toggle({ checked, onChange, label, help }: { checked: boolean; onChange: (v: boolean) => void; label: string; help: string }) {
    return (
        <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-1" style={{ accentColor: GOLD }} />
            <span>
                <span className="block text-sm font-medium" style={{ color: INK }}>{label}</span>
                <span className="block text-xs" style={{ color: MUTED }}>{help}</span>
            </span>
        </label>
    )
}

/** Booking settings → Client agreements: what clients tick before they can book. */
export function AgreementSettingsEditor({ value, onChange }: { value: AgreementSettings; onChange: (v: AgreementSettings) => void }) {
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>Always asked</p>
                <Fixed>Your cancellation and refund policy</Fixed>
                <Fixed>Permission to charge a saved card, when you have a no-show or late cancellation fee</Fixed>
                <Fixed>AfroAllure’s Terms &amp; Conditions and Privacy Policy</Fixed>
            </div>
            <Toggle
                checked={value.priceChange.enabled}
                onChange={enabled => onChange({ ...value, priceChange: { ...value.priceChange, enabled } })}
                label="Clients agree the price can change if their service changes"
                help="Recommended: no surprises if the size, length or add-ons change at the appointment."
            />
            {value.priceChange.enabled && (
                <label className="ml-7 flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                    In your words (optional; {'{business}'} becomes your business name)
                    <textarea rows={3} maxLength={600} value={value.priceChange.text} onChange={e => onChange({ ...value, priceChange: { ...value.priceChange, text: e.target.value } })}
                        placeholder={DEFAULT_PRICE_CHANGE_TEXT}
                        className="w-full resize-none rounded-lg border px-2 py-1.5 text-sm" style={{ borderColor: LINE, color: INK, background: '#fff' }} />
                </label>
            )}
            <Toggle
                checked={value.requireAge}
                onChange={requireAge => onChange({ ...value, requireAge })}
                label="Clients confirm they’re 18+, or a parent or guardian is booking"
                help="Recommended: a minor can’t agree to your policy or fees on their own."
            />
            <Toggle
                checked={value.photoConsent}
                onChange={photoConsent => onChange({ ...value, photoConsent })}
                label="Ask for photo consent"
                help="An optional, unticked box: clients can let you post photos of their finished look. Booking never depends on it."
            />
            <Toggle
                checked={value.waiver.enabled}
                onChange={enabled => onChange({ ...value, waiver: { ...value.waiver, enabled } })}
                label="Add your own waiver"
                help="For chemical services, allergies or patch tests. Clients must agree to it to book."
            />
            {value.waiver.enabled && (
                <div className="flex flex-col gap-2 rounded-xl p-3" style={{ background: SOFT }}>
                    <label className="flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                        Title
                        <input value={value.waiver.title} maxLength={80} onChange={e => onChange({ ...value, waiver: { ...value.waiver, title: e.target.value } })}
                            className="h-9 rounded-lg border px-2 text-sm" style={{ borderColor: LINE, color: INK, background: '#fff' }} />
                    </label>
                    <label className="flex flex-col gap-1 text-xs" style={{ color: MUTED }}>
                        Waiver text
                        <textarea rows={5} maxLength={4000} value={value.waiver.text} onChange={e => onChange({ ...value, waiver: { ...value.waiver, text: e.target.value } })}
                            placeholder="e.g. I’ve told my stylist about any allergies or scalp conditions. I understand relaxers and color can cause irritation…"
                            className="w-full resize-none rounded-lg border px-2 py-1.5 text-sm" style={{ borderColor: LINE, color: INK, background: '#fff' }} />
                    </label>
                    {!value.waiver.text.trim() && <p className="text-xs" style={{ color: '#C83737' }}>Add the waiver text, or turn the waiver off.</p>}
                </div>
            )}
            <p className="text-xs" style={{ color: MUTED }}>
                Text message reminders have their own separate, optional box. Every client gets a copy of what they agreed to in their confirmation email.
            </p>
        </div>
    )
}
