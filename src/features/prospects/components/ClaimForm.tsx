'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarCheck, Bell, CreditCard, Loader2 } from 'lucide-react'
import { AgreementCheckbox } from '@/app/(auth)/AgreementCheckbox'
import { PageThumbnail } from '@/features/builder/render/PageThumbnail'
import type { BuilderData } from '@/features/builder/config'
import type { SiteInfo } from '@/features/siteBuilder/siteData'
import { claimProspectAction } from '../server/actions'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const CORAL = '#FC6161'
const SERIF = "'Fraunces', Georgia, serif"

/** Claiming a prospect site: their site on one side, a password and the terms on the other. */
export function ClaimForm({ code, token, email, businessName, previewHref, page, info, planType, expiresAt }: {
    code: string
    token: string
    email: string
    businessName: string
    previewHref: string
    page: unknown
    info: SiteInfo
    planType: 'STARTER' | 'GROWTH'
    expiresAt: string | null
}) {
    const router = useRouter()
    const [password, setPassword] = useState('')
    const [confirm, setConfirm] = useState('')
    const [terms, setTerms] = useState(false)
    const [privacy, setPrivacy] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        if (password.length < 8) return setError('Use at least 8 characters for your password.')
        if (password !== confirm) return setError('The passwords don’t match.')
        if (!terms || !privacy) return setError('Please accept the Terms of Service and Privacy Policy to continue.')
        setBusy(true)
        const r = await claimProspectAction({ code, token, password, acceptedTerms: true })
        if (!r.ok) {
            setBusy(false)
            setError(r.error)
            return
        }
        router.replace('/dashboard')
    }

    const until = expiresAt ? new Date(expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : null
    return (
        <main className="min-h-screen" style={{ background: '#FAF7F2', color: INK, fontFamily: 'Inter, system-ui, sans-serif' }}>
            <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-16">
                <section className="order-2 lg:order-1">
                    <div className="overflow-hidden rounded-2xl" style={{ boxShadow: '0 24px 60px -24px rgba(26,24,24,.35)', border: `1px solid ${LINE}`, background: '#FFFFFF' }}>
                        <PageThumbnail page={page as BuilderData} metadata={{ info, basePath: previewHref, planType, still: true }} width={1280} height={1500} />
                    </div>
                    <p className="mt-3 text-center text-sm" style={{ color: MUTED }}>
                        <a href={previewHref} target="_blank" rel="noreferrer" className="underline">Open the full site</a>
                    </p>
                </section>

                <section className="order-1 lg:order-2 lg:sticky lg:top-10">
                    <p className="text-xs font-semibold uppercase tracking-[.18em]" style={{ color: '#A8803F' }}>Made for you</p>
                    <h1 className="mt-2 text-4xl leading-[1.05] sm:text-5xl" style={{ fontFamily: SERIF }}>Claim {businessName}</h1>
                    <p className="mt-4 text-[15px] leading-relaxed" style={{ color: '#3A3532' }}>
                        Your website, services and hours are ready. Set a password and it goes live with online booking{until ? `. Claim it by ${until} to keep it` : ''}.
                    </p>
                    <ul className="mt-5 grid gap-2 text-sm" style={{ color: '#3A3532' }}>
                        <li className="flex items-center gap-2"><CalendarCheck size={16} color={CORAL} /> Clients book and pay deposits online</li>
                        <li className="flex items-center gap-2"><Bell size={16} color={CORAL} /> Automatic reminders cut no-shows</li>
                        <li className="flex items-center gap-2"><CreditCard size={16} color={CORAL} /> Payments go straight to your bank</li>
                    </ul>

                    <form onSubmit={submit} className="mt-7 grid gap-4 rounded-2xl p-5 sm:p-6" style={{ background: '#FFFFFF', border: `1px solid ${LINE}` }}>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Email
                            <input type="email" value={email} readOnly className="h-11 rounded-xl px-3.5 text-[15px]" style={{ border: `1px solid ${LINE}`, background: '#F7F4EF', color: MUTED }} />
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Create a password
                            <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} disabled={busy}
                                className="h-11 rounded-xl px-3.5 text-[15px] outline-none" style={{ border: `1px solid ${LINE}` }} />
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Confirm password
                            <input type="password" autoComplete="new-password" required value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy}
                                className="h-11 rounded-xl px-3.5 text-[15px] outline-none" style={{ border: `1px solid ${LINE}` }} />
                        </label>
                        <div className="grid gap-3 pt-1">
                            <AgreementCheckbox id="claim-terms" checked={terms} onChange={setTerms} disabled={busy}>
                                I agree to the{' '}
                                <Link href="/beta-agreement" target="_blank" className="font-semibold" style={{ color: '#C83737' }}>Beta Participation Agreement</Link> and{' '}
                                <Link href="/terms" target="_blank" className="font-semibold" style={{ color: '#C83737' }}>Terms of Service</Link>.
                            </AgreementCheckbox>
                            <AgreementCheckbox id="claim-privacy" checked={privacy} onChange={setPrivacy} disabled={busy}>
                                I have read the <Link href="/privacy" target="_blank" className="font-semibold" style={{ color: '#C83737' }}>Privacy Policy</Link>.
                            </AgreementCheckbox>
                        </div>
                        {error && <p role="alert" className="text-sm" style={{ color: '#C83737' }}>{error}</p>}
                        <button type="submit" disabled={busy} className="flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold disabled:opacity-60" style={{ background: CORAL, color: '#FFFFFF' }}>
                            {busy && <Loader2 size={16} className="animate-spin" />} {busy ? 'Setting up your account…' : 'Claim my website'}
                        </button>
                    </form>
                </section>
            </div>
        </main>
    )
}
