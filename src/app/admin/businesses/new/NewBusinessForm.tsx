'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBusinessAccountAction } from '@/features/admin/server/actions'
import { DEFAULT_FREE_DAYS, daysFromNow, type AdminPlanChoice } from '@/features/admin/plans'
import { slugify } from '@/lib/businessSlug'
import { DEFAULT_EXPIRY_DAYS, type ExpiryDays } from '@/features/claimExpiry/expiry'
import { ExpiryPicker } from '../ExpiryPicker'
import { ADMIN, Card, buttonStyle, inputStyle } from '../../ui'

export const ZONES = [
    ['America/New_York', 'Eastern'],
    ['America/Chicago', 'Central'],
    ['America/Denver', 'Mountain'],
    ['America/Phoenix', 'Arizona'],
    ['America/Los_Angeles', 'Pacific'],
    ['America/Anchorage', 'Alaska'],
    ['Pacific/Honolulu', 'Hawaii'],
] as const

type PlanKind = AdminPlanChoice['kind']

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1 min-w-0">
            <label htmlFor={id} className="text-xs" style={{ color: ADMIN.muted }}>{label}</label>
            {children}
            {hint && <p className="text-xs" style={{ color: ADMIN.muted }}>{hint}</p>}
        </div>
    )
}

const input = 'rounded-lg px-3 py-2 text-sm outline-none w-full'

export function NewBusinessForm({ bookingDomain }: { bookingDomain: string }) {
    const router = useRouter()
    const [f, setF] = useState({
        email: '', businessName: '', urlName: '', timezone: 'America/New_York',
        line_1: '', line_2: '', city: '', state: '', zip_code: '', consentNote: '',
    })
    const [plan, setPlan] = useState<PlanKind>('growth_free')
    const [until, setUntil] = useState(daysFromNow(DEFAULT_FREE_DAYS))
    const [reason, setReason] = useState('')
    const [expiryDays, setExpiryDays] = useState<ExpiryDays | null>(DEFAULT_EXPIRY_DAYS)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

    const suggested = slugify(f.businessName)

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        setBusy(true)
        setError(null)
        const choice: AdminPlanChoice = plan === 'lifetime' ? { kind: 'lifetime', reason } : plan === 'growth_free' ? { kind: 'growth_free', until } : { kind: 'starter' }
        const res = await createBusinessAccountAction({
            email: f.email, businessName: f.businessName, urlName: f.urlName, timezone: f.timezone,
            address: { line_1: f.line_1, line_2: f.line_2, city: f.city, state: f.state, zip_code: f.zip_code },
            consentNote: f.consentNote, plan: choice, expiryDays,
        })
        if (!res.ok) {
            setError(res.error)
            setBusy(false)
            return
        }
        router.push(`/admin/businesses/${res.data.businessId}?created=1`)
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-4 max-w-3xl">
            <Card title="Owner and business">
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field id="nb-email" label="Owner's email"><input id="nb-email" type="email" required value={f.email} onChange={set('email')} className={input} style={inputStyle} /></Field>
                    <Field id="nb-name" label="Business name"><input id="nb-name" required value={f.businessName} onChange={set('businessName')} className={input} style={inputStyle} /></Field>
                    <Field id="nb-url" label="Booking link" hint={`${(f.urlName || suggested || 'yourname')}.${bookingDomain}`}>
                        <input id="nb-url" value={f.urlName} placeholder={suggested || 'made from the business name'} onChange={e => setF({ ...f, urlName: slugify(e.target.value) })} className={input} style={inputStyle} />
                    </Field>
                    <Field id="nb-tz" label="Time zone">
                        <select id="nb-tz" value={f.timezone} onChange={set('timezone')} className={input} style={inputStyle}>
                            {ZONES.map(([z, label]) => <option key={z} value={z}>{label}</option>)}
                        </select>
                    </Field>
                </div>
            </Card>

            <Card title="Address (optional)">
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field id="nb-l1" label="Street"><input id="nb-l1" value={f.line_1} onChange={set('line_1')} className={input} style={inputStyle} /></Field>
                    <Field id="nb-l2" label="Suite or unit"><input id="nb-l2" value={f.line_2} onChange={set('line_2')} className={input} style={inputStyle} /></Field>
                    <Field id="nb-city" label="City"><input id="nb-city" value={f.city} onChange={set('city')} className={input} style={inputStyle} /></Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field id="nb-state" label="State"><input id="nb-state" maxLength={2} value={f.state} onChange={set('state')} className={input} style={inputStyle} /></Field>
                        <Field id="nb-zip" label="ZIP"><input id="nb-zip" value={f.zip_code} onChange={set('zip_code')} className={input} style={inputStyle} /></Field>
                    </div>
                </div>
                <p className="text-xs" style={{ color: ADMIN.muted }}>Leave it empty for mobile stylists; they can add it later.</p>
            </Card>

            <Card title="If they don't claim it">
                <p className="text-xs" style={{ color: ADMIN.muted }}>
                    The clock starts now. They get reminders 3 days and 1 day before. Then the site comes down and the account is hidden; you can revive it for 30 days, then it&apos;s deleted. You can extend it any time.
                </p>
                <ExpiryPicker value={expiryDays} onChange={setExpiryDays} allowNever />
            </Card>

            <Card title="Plan">
                <div className="flex flex-col gap-2 text-sm">
                    {([
                        ['growth_free', 'Growth, free until a date', 'Moves to Starter on that date unless they subscribe.'],
                        ['starter', 'Starter', 'Free plan with the per-booking fee.'],
                        ['lifetime', 'Lifetime access (creator)', 'Invite-only. Growth and future features free for good.'],
                    ] as const).map(([k, label, hint]) => (
                        <label key={k} className="flex items-start gap-2 cursor-pointer">
                            <input type="radio" name="nb-plan" id={`nb-plan-${k}`} checked={plan === k} onChange={() => setPlan(k)} className="mt-1" />
                            <span><span style={{ color: ADMIN.cream }}>{label}</span><br /><span className="text-xs" style={{ color: ADMIN.muted }}>{hint}</span></span>
                        </label>
                    ))}
                </div>
                {plan === 'growth_free' && (
                    <Field id="nb-until" label="Free until"><input id="nb-until" type="date" value={until} onChange={e => setUntil(e.target.value)} className={`${input} max-w-xs`} style={inputStyle} /></Field>
                )}
                {plan === 'lifetime' && (
                    <Field id="nb-reason" label="Why they get lifetime access"><input id="nb-reason" value={reason} placeholder="Content partner, 4 reels" onChange={e => setReason(e.target.value)} className={input} style={inputStyle} /></Field>
                )}
            </Card>

            <Card title="Their agreement">
                <Field id="nb-consent" label="How the owner agreed to have this account set up" hint="Kept on the account. Only create accounts for people who said yes.">
                    <input id="nb-consent" required value={f.consentNote} placeholder="Instagram DM, Dec 9: 'yes please set it up'" onChange={set('consentNote')} className={input} style={inputStyle} />
                </Field>
            </Card>

            {error && <p className="text-sm" role="alert" style={{ color: ADMIN.red }}>{error}</p>}
            <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={busy} className="text-sm px-4 py-2 rounded-lg font-medium disabled:opacity-50" style={buttonStyle(true)}>
                    {busy ? 'Creating…' : 'Create account'}
                </button>
                <p className="text-xs" style={{ color: ADMIN.muted }}>Nothing is emailed yet. You send the invite from the business page when it's ready.</p>
            </div>
        </form>
    )
}
