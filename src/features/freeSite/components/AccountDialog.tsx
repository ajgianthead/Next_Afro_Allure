'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Mail, X } from 'lucide-react'
import { useTurnstile } from '@/lib/abuse/useTurnstile'
import { browserTimezone } from '@/lib/timezone'
import { FeeDisclosure } from '@/components/FeeDisclosure'
import { AgreementCheckbox } from '@/app/(auth)/AgreementCheckbox'
import { ResendConfirmationButton } from '@/app/(auth)/ResendConfirmationButton'
import { BRAND, INPUT_CLASS, SERIF, inputStyle } from '@/features/welcomeSetup/components/shared'
import { createFreeSiteAccountAction } from '../server/actions'
import { clearGuestSite, type GuestSetup } from '../guestSite'

/**
 * "Create your free account to publish": the signup form, sending the site
 * and setup along so they're saved to the new account. Then the dashboard,
 * where the site goes live, or "check your email" first when Supabase asks
 * new accounts to confirm their email.
 */
export function AccountDialog({ setup, page, onClose, loginHref }: {
    setup: GuestSetup
    page: unknown
    onClose: () => void
    loginHref: string
}) {
    const router = useRouter()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [agreement, setAgreement] = useState({ terms: false, privacy: false })
    const [marketingOptIn, setMarketingOptIn] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [checkEmail, setCheckEmail] = useState<string | null>(null)
    const { turnstile, getToken } = useTurnstile('signup')
    const first = useRef<HTMLInputElement>(null)

    useEffect(() => { first.current?.focus() }, [])
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !loading && !checkEmail) onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [loading, checkEmail, onClose])

    const canSubmit = email.trim().length > 0 && password.length >= 6 && agreement.terms && agreement.privacy

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!canSubmit || loading) return
        setLoading(true)
        setError(null)
        try {
            const res = await createFreeSiteAccountAction({
                email: email.trim(),
                password,
                marketingOptIn,
                turnstileToken: await getToken(),
                timezone: browserTimezone(),
                setup,
                page,
            })
            if (!res.ok) {
                setError(res.error)
                setLoading(false)
                return
            }
            // The account has the site now; this browser's copy isn't needed.
            if (res.data.complete) clearGuestSite()
            if (res.data.needsEmailConfirmation) {
                setCheckEmail(email.trim())
                setLoading(false)
                return
            }
            router.replace('/dashboard')
        } catch {
            setError('Something went wrong. Please try again.')
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onClick={() => { if (!loading && !checkEmail) onClose() }}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="free-site-account-title"
                className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl p-6 sm:p-7"
                style={{ backgroundColor: '#FFFFFF', border: `1px solid ${BRAND.border}`, boxShadow: '0 30px 80px -30px rgba(0,0,0,.5)' }}
                onClick={e => e.stopPropagation()}
            >
                {checkEmail ? (
                    <div className="text-center">
                        <Mail size={28} className="mx-auto mb-4" color={BRAND.coral} />
                        <h2 id="free-site-account-title" style={{ fontFamily: SERIF, fontSize: 22, color: BRAND.ink }}>Check your email</h2>
                        <p className="mt-3 text-sm leading-relaxed" style={{ color: BRAND.warm }}>
                            We sent a link to <strong style={{ color: BRAND.ink }}>{checkEmail}</strong>. Click it to confirm your
                            email. Your site is saved to your account and goes live as soon as you open your dashboard.
                        </p>
                        <p className="mt-4 text-xs leading-relaxed" style={{ color: BRAND.warm }}>Don&apos;t see it? Check your spam or promotions folder.</p>
                        <div className="mt-5"><ResendConfirmationButton email={checkEmail} /></div>
                    </div>
                ) : (
                    <>
                        <button type="button" onClick={onClose} disabled={loading} aria-label="Close"
                            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-50" style={{ color: BRAND.warm }}>
                            <X size={18} />
                        </button>
                        <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: BRAND.coral }}>Almost live</p>
                        <h2 id="free-site-account-title" className="mt-1 pr-8" style={{ fontFamily: SERIF, fontSize: 22, color: BRAND.ink, lineHeight: 1.25 }}>
                            Create your free account to publish
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed" style={{ color: BRAND.warm }}>
                            Your account runs the booking system behind <strong style={{ color: BRAND.ink }}>{setup.businessName.trim()}</strong>:
                            your calendar, client list, reminders and payments. Your site and everything you set up come with you.
                        </p>

                        {error && (
                            <div role="alert" className="mt-4 flex items-center gap-2 rounded-xl px-3.5 py-3 text-sm" style={{ backgroundColor: 'rgba(252,97,97,0.08)', color: BRAND.error }}>
                                <AlertCircle size={14} className="shrink-0" />{error}
                            </div>
                        )}

                        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
                            <Field label="Email" htmlFor="free-site-email">
                                <input ref={first} id="free-site-email" type="email" required autoComplete="email" value={email}
                                    onChange={e => setEmail(e.target.value)} disabled={loading} className={INPUT_CLASS} style={inputStyle()} />
                            </Field>
                            <Field label="Password" htmlFor="free-site-password">
                                <input id="free-site-password" type="password" required minLength={6} autoComplete="new-password" value={password}
                                    onChange={e => setPassword(e.target.value)} disabled={loading} className={INPUT_CLASS} style={inputStyle()} />
                                {password.length > 0 && password.length < 6 && (
                                    <p className="text-xs" style={{ color: BRAND.gold }}>Password must be at least 6 characters</p>
                                )}
                            </Field>

                            <div className="flex flex-col gap-3 pt-2" style={{ borderTop: '1px solid #F0EBE3' }}>
                                <AgreementCheckbox id="free-site-terms" checked={agreement.terms} onChange={v => setAgreement(a => ({ ...a, terms: v }))} disabled={loading}>
                                    I agree to the{' '}
                                    <Link href="/beta-agreement" target="_blank" className="font-semibold hover:opacity-70" style={{ color: '#C83737' }}>Beta Participation Agreement</Link>{' '}
                                    and{' '}
                                    <Link href="/terms" target="_blank" className="font-semibold hover:opacity-70" style={{ color: '#C83737' }}>Terms of Service</Link>.
                                </AgreementCheckbox>
                                <AgreementCheckbox id="free-site-privacy" checked={agreement.privacy} onChange={v => setAgreement(a => ({ ...a, privacy: v }))} disabled={loading}>
                                    I have read the{' '}
                                    <Link href="/privacy" target="_blank" className="font-semibold hover:opacity-70" style={{ color: '#C83737' }}>Privacy Policy</Link>{' '}
                                    and understand how my data will be used.
                                </AgreementCheckbox>
                                <AgreementCheckbox id="free-site-marketing" checked={marketingOptIn} onChange={setMarketingOptIn} disabled={loading}>
                                    I&rsquo;d like to receive marketing emails and product updates.
                                </AgreementCheckbox>
                            </div>

                            <FeeDisclosure signup />

                            <button type="submit" disabled={!canSubmit || loading}
                                className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
                                style={{ backgroundColor: BRAND.coral, color: '#FFFFFF' }}>
                                {loading && <Loader2 size={14} className="animate-spin" />}
                                {loading ? 'Creating your account…' : 'Create account and publish'}
                            </button>
                            {turnstile}
                        </form>
                        <p className="mt-4 text-center text-xs" style={{ color: BRAND.warm }}>
                            Already have an account?{' '}
                            <Link href={loginHref} className="font-semibold underline" style={{ color: '#C83737' }}>Log in</Link>
                        </p>
                    </>
                )}
            </div>
        </div>
    )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={htmlFor} className="text-xs font-medium" style={{ color: BRAND.warm }}>{label}</label>
            {children}
        </div>
    )
}
