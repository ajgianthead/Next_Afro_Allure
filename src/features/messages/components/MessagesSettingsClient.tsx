'use client'

import { useRef, useState } from 'react'
import { Lock, RotateCcw } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { useUpgrade } from '@/features/billing/components/UpgradeDialog'
import { SmsAddonSection } from '@/features/billing/components/SmsAddonSection'
import { smsTemplates } from '@/lib/sms/templates'
import {
    EMAIL_MAX, MESSAGE_DEFS, MESSAGE_TAGS, SAMPLE_VALUES, SMS_MAX, fillTags, messageProblem,
    type CustomMessages, type MessageDef, type MessageType,
} from '../messages'
import { saveMessageSettingsAction, type ReminderSettingsInput } from '../server/actions'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'
const BRAND = { gold: '#C9974A', dark: '#1A1818', warm: '#6F6863', sand: '#E8E2D6', cream: '#FAF7F2', red: '#FC6161' }

function Section({ label, caption, children }: { label: string; caption?: string; children: React.ReactNode }) {
    return (
        <div className="rounded-2xl p-5 border" style={{ borderColor: BRAND.sand, backgroundColor: 'white' }}>
            <p className="text-xs font-semibold tracking-widest" style={{ color: BRAND.gold }}>{label.toUpperCase()}</p>
            {caption && <p className="text-xs mt-1" style={{ color: BRAND.warm }}>{caption}</p>}
            <div className="mt-4 space-y-4">{children}</div>
        </div>
    )
}

function Row({ label, description, checked, disabled, onChange }: { label: string; description?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
    return (
        <label className="flex items-start justify-between gap-4" style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}>
            <span>
                <span className="block text-sm font-medium" style={{ color: BRAND.dark }}>{label}</span>
                {description && <span className="block text-xs mt-0.5" style={{ color: BRAND.warm }}>{description}</span>}
            </span>
            <Checkbox aria-label={label} checked={checked} disabled={disabled} onCheckedChange={(v: boolean) => onChange(!!v)} />
        </label>
    )
}

function GrowthNote({ text }: { text: string }) {
    const { openUpgrade } = useUpgrade()
    return (
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'rgba(201,151,74,0.08)', border: '1px solid rgba(201,151,74,0.2)' }}>
            <Lock size={13} className="shrink-0" style={{ color: BRAND.gold }} />
            <p className="text-xs flex-1" style={{ color: BRAND.warm }}>{text}</p>
            <button onClick={() => openUpgrade()} className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg" style={{ backgroundColor: BRAND.red, color: 'white' }}>
                Upgrade →
            </button>
        </div>
    )
}

/** Sample text as the client would get it. */
function smsPreview(def: MessageDef, text: string, businessName: string): string {
    const v = { ...SAMPLE_VALUES, businessName }
    const custom = text.trim() && !messageProblem(text, 'sms') ? fillTags(text, v) : null
    const when = `${v.date} at ${v.time}`
    if (def.type === 'confirmation') return smsTemplates.clientConfirmation({ business: businessName, service: v.service, when, custom })
    if (def.type === 'reminder') return smsTemplates.clientReminder({ business: businessName, service: v.service, when, kind: 'day', custom })
    return smsTemplates.clientPaymentLink({ business: businessName, service: v.service, url: 'afroallure.co/p/1a2b3c', custom })
}

function MessageEditor({ def, value, onChange, businessName, disabled }: {
    def: MessageDef
    value: { email?: string; sms?: string }
    onChange: (v: { email?: string; sms?: string }) => void
    businessName: string
    disabled: boolean
}) {
    const emailRef = useRef<HTMLTextAreaElement>(null)
    const smsRef = useRef<HTMLInputElement>(null)
    const [focus, setFocus] = useState<'email' | 'sms'>('email')
    const email = value.email ?? ''
    const sms = value.sms ?? ''
    const emailProblem = email ? messageProblem(email, 'email') : null
    const smsProblem = sms ? messageProblem(sms, 'sms') : null
    const sample = { ...SAMPLE_VALUES, businessName }

    const insertTag = (tag: string) => {
        const channel = def.sms ? focus : 'email'
        const el = channel === 'email' ? emailRef.current : smsRef.current
        const current = channel === 'email' ? email : sms
        const start = el?.selectionStart ?? current.length
        const end = el?.selectionEnd ?? current.length
        const next = current.slice(0, start) + tag + current.slice(end)
        onChange({ ...value, [channel]: next })
        requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + tag.length, start + tag.length) })
    }

    return (
        <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: BRAND.sand }} data-testid={`message-${def.type}`}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-semibold" style={{ color: BRAND.dark }}>{def.label}</p>
                    <p className="text-xs" style={{ color: BRAND.warm }}>{def.when}</p>
                </div>
                {(email || sms) && !disabled && (
                    <button type="button" onClick={() => onChange({})} className="flex items-center gap-1 text-xs font-medium shrink-0" style={{ color: BRAND.warm }}>
                        <RotateCcw size={12} /> Reset to default
                    </button>
                )}
            </div>

            <div>
                <p className="text-xs font-medium mb-1" style={{ color: BRAND.warm }}>Email opening</p>
                <textarea
                    ref={emailRef}
                    aria-label={`${def.label} email wording`}
                    value={email}
                    disabled={disabled}
                    maxLength={EMAIL_MAX}
                    onFocus={() => setFocus('email')}
                    onChange={e => onChange({ ...value, email: e.target.value })}
                    placeholder={def.email}
                    rows={3}
                    className="w-full rounded-xl px-3 py-2 text-sm outline-none border disabled:opacity-60"
                    style={{ borderColor: emailProblem ? '#C83737' : BRAND.sand, backgroundColor: '#FAFAFA', color: BRAND.dark }}
                />
                {emailProblem && <p className="text-xs mt-1" style={{ color: '#C83737' }}>{emailProblem}</p>}
            </div>

            {def.sms && (
                <div>
                    <p className="text-xs font-medium mb-1" style={{ color: BRAND.warm }}>Text (with SMS Reminders)</p>
                    <input
                        ref={smsRef}
                        aria-label={`${def.label} text wording`}
                        value={sms}
                        disabled={disabled}
                        maxLength={SMS_MAX}
                        onFocus={() => setFocus('sms')}
                        onChange={e => onChange({ ...value, sms: e.target.value })}
                        placeholder={def.sms}
                        className="w-full rounded-xl px-3 py-2 text-sm outline-none border disabled:opacity-60"
                        style={{ borderColor: smsProblem ? '#C83737' : BRAND.sand, backgroundColor: '#FAFAFA', color: BRAND.dark }}
                    />
                    <div className="flex justify-between mt-1">
                        <p className="text-xs" style={{ color: smsProblem ? '#C83737' : BRAND.warm }}>{smsProblem ?? 'Your business name goes in front; the link and "Reply STOP to opt out." are added for you.'}</p>
                        <p className="text-xs shrink-0 ml-2" style={{ color: BRAND.warm }}>{sms.length}/{SMS_MAX}</p>
                    </div>
                </div>
            )}

            {!disabled && (
                <div className="flex flex-wrap gap-1.5">
                    {MESSAGE_TAGS.filter(tag => !def.noTime || (tag !== '{date}' && tag !== '{time}')).map(tag => (
                        <button key={tag} type="button" onMouseDown={e => e.preventDefault()} onClick={() => insertTag(tag)}
                            className="text-xs px-2 py-1 rounded-lg border" style={{ borderColor: BRAND.sand, color: BRAND.dark, backgroundColor: BRAND.cream }}>
                            {tag}
                        </button>
                    ))}
                </div>
            )}

            <div className="rounded-xl p-3 space-y-2" style={{ backgroundColor: BRAND.cream }} data-testid="message-preview">
                <p className="text-[11px] font-semibold tracking-widest" style={{ color: BRAND.gold }}>PREVIEW</p>
                <p className="text-sm" style={{ color: BRAND.dark }}>{fillTags(email.trim() && !emailProblem ? email : def.email, sample)}</p>
                {def.sms && <p className="text-xs" style={{ color: BRAND.warm }}>Text: {smsPreview(def, sms, businessName)}</p>}
            </div>
        </div>
    )
}

export default function MessagesSettingsClient({ initial, growth, businessName }: { initial: ReminderSettingsInput; growth: boolean; businessName: string }) {
    const [settings, setSettings] = useState<ReminderSettingsInput>(initial)
    const [saving, setSaving] = useState(false)
    const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
    const { openUpgrade } = useUpgrade()

    const setNotif = (k: keyof ReminderSettingsInput['notifications'], v: boolean) => setSettings(s => ({ ...s, notifications: { ...s.notifications, [k]: v } }))
    const setClient = (k: keyof ReminderSettingsInput['app_reminders'], v: boolean) => setSettings(s => ({ ...s, app_reminders: { ...s.app_reminders, [k]: v } }))
    const setMessage = (type: MessageType, v: { email?: string; sms?: string }) => setSettings(s => {
        const messages: CustomMessages = { ...s.messages, [type]: v }
        return { ...s, messages }
    })

    const problem = MESSAGE_DEFS.some(d => {
        const m = settings.messages[d.type]
        return (m?.email && messageProblem(m.email, 'email')) || (m?.sms && messageProblem(m.sms, 'sms'))
    })

    const save = async () => {
        setSaving(true)
        setStatus(null)
        try {
            const res = await saveMessageSettingsAction(settings)
            setStatus(res.ok ? { ok: true, text: 'Saved.' } : { ok: false, text: res.error })
        } catch {
            setStatus({ ok: false, text: 'Something went wrong. Please try again.' })
        }
        setSaving(false)
    }

    return (
        <div className="p-6 max-w-2xl space-y-8" data-testid="messages-settings">
            <div>
                <h1 className="text-2xl font-semibold" style={{ fontFamily: SERIF, color: BRAND.dark }}>Reminders & messages</h1>
                <p className="text-sm mt-1" style={{ color: BRAND.warm }}>What you and your clients hear from AfroAllure, and in whose words</p>
            </div>

            <Section label="Alerts to you" caption="Emails to your business email.">
                <Row label="Email me when a client books, reschedules or cancels" checked={settings.notifications.email} onChange={v => setNotif('email', v)} />
                <Row label="Remind me 24 hours before each appointment" checked={settings.notifications.email_24} disabled={!growth} onChange={v => setNotif('email_24', v)} />
                <Row label="Remind me 1 hour before each appointment" checked={settings.notifications.email_1} disabled={!growth} onChange={v => setNotif('email_1', v)} />
                {!growth && <GrowthNote text="Appointment reminders are part of the Growth plan." />}
            </Section>

            <Section label="Client reminders" caption="Emails to your clients before their appointments, and texts too with SMS Reminders.">
                <Row label="Remind clients 24 hours before their appointment" checked={settings.app_reminders.email_24} disabled={!growth} onChange={v => setClient('email_24', v)} />
                <Row label="Remind clients 1 hour before their appointment" checked={settings.app_reminders.email_1} disabled={!growth} onChange={v => setClient('email_1', v)} />
                {!growth && <GrowthNote text="Client reminders are part of the Growth plan." />}
            </Section>

            <Section label="Texts">
                <SmsAddonSection onUpgrade={() => openUpgrade()} />
            </Section>

            <Section
                label="Your wording"
                caption="Write the opening of each email (and the text, with SMS Reminders) in your own voice. Leave a box empty to use ours. Emails still come from AfroAllure's no-reply address, and the appointment details, policy, and the reschedule, cancel and pay buttons are always added for you."
            >
                {!growth && <GrowthNote text="Custom wording is part of the Growth plan." />}
                {MESSAGE_DEFS.map(def => (
                    <MessageEditor
                        key={def.type}
                        def={def}
                        value={settings.messages[def.type] ?? {}}
                        onChange={v => setMessage(def.type, v)}
                        businessName={businessName}
                        disabled={!growth}
                    />
                ))}
            </Section>

            <div className="flex items-center gap-3">
                <button
                    onClick={save}
                    disabled={saving || !!problem}
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-50"
                    style={{ backgroundColor: BRAND.dark, color: 'white' }}
                >
                    {saving ? 'Saving…' : 'Save Changes'}
                </button>
                {status && <p role="status" className="text-sm" style={{ color: status.ok ? '#16a34a' : '#C83737' }}>{status.text}</p>}
            </div>
        </div>
    )
}
