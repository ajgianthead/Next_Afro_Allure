'use client'

import { useState } from 'react'
import { Check, Copy, Lock, RefreshCw } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { useUpgrade } from '@/features/billing/components/UpgradeDialog'
import { refreshImportAction, resetFeedAction, saveImportUrlAction, setFeedNamesAction, type CalendarSettings } from '../server/actions'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'
const BRAND = { gold: '#C9974A', dark: '#1A1818', warm: '#6F6863', sand: '#E8E2D6', cream: '#FAF7F2', red: '#FC6161' }

function Section({ label, caption, children }: { label: string; caption?: string; children: React.ReactNode }) {
    return (
        <div className="rounded-2xl p-5 border" style={{ borderColor: BRAND.sand, backgroundColor: 'white' }}>
            <p className="text-xs font-semibold tracking-widest" style={{ color: BRAND.gold }}>{label.toUpperCase()}</p>
            {caption && <p className="text-xs mt-1 leading-relaxed" style={{ color: BRAND.warm }}>{caption}</p>}
            <div className="mt-4 space-y-4">{children}</div>
        </div>
    )
}

function Steps({ items }: { items: [string, string][] }) {
    return (
        <div className="grid gap-2 sm:grid-cols-3">
            {items.map(([app, how]) => (
                <div key={app} className="rounded-xl p-3 text-xs" style={{ backgroundColor: BRAND.cream, color: BRAND.warm }}>
                    <p className="font-semibold mb-1" style={{ color: BRAND.dark }}>{app}</p>
                    {how}
                </div>
            ))}
        </div>
    )
}

function statusText(s: CalendarSettings): { ok: boolean; text: string } | null {
    if (!s.importUrl) return null
    if (!s.importStatus) return { ok: true, text: 'Connected. Checking your calendar…' }
    const when = s.importedAt ? new Date(s.importedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
    if (s.importStatus.startsWith('error:')) return { ok: false, text: `${s.importStatus.slice(6)}${when ? ` (checked ${when})` : ''}` }
    return { ok: true, text: `Connected. ${s.upcomingBusy} upcoming busy ${s.upcomingBusy === 1 ? 'time' : 'times'} blocked${when ? `, last checked ${when}` : ''}. We check again every 30 minutes.` }
}

export default function CalendarSyncClient({ initial }: { initial: CalendarSettings }) {
    const [s, setS] = useState(initial)
    const [busy, setBusy] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)
    const [url, setUrl] = useState(initial.importUrl)
    const [confirmReset, setConfirmReset] = useState(false)
    const { openUpgrade } = useUpgrade()

    const run = async (key: string, fn: () => Promise<{ ok: true; settings: CalendarSettings } | { ok: false; error: string }>) => {
        setBusy(key)
        setError(null)
        try {
            const res = await fn()
            if (res.ok) { setS(res.settings); setUrl(res.settings.importUrl) } else setError(res.error)
        } catch {
            setError('Something went wrong. Please try again.')
        }
        setBusy(null)
    }

    const copy = async () => {
        await navigator.clipboard.writeText(s.feedUrl).catch(() => {})
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const status = statusText(s)

    return (
        <div className="p-6 max-w-2xl space-y-8" data-testid="calendar-sync">
            <div>
                <h1 className="text-2xl font-semibold" style={{ fontFamily: SERIF, color: BRAND.dark }}>Calendar sync</h1>
                <p className="text-sm mt-1" style={{ color: BRAND.warm }}>See your bookings in your own calendar, and keep your busy times from being booked</p>
            </div>

            {error && <p role="alert" className="text-sm rounded-xl px-3 py-2" style={{ color: '#C83737', backgroundColor: 'rgba(200,55,55,0.06)' }}>{error}</p>}

            <Section
                label="Your bookings in your calendar"
                caption="Subscribe to this private link in Google, Apple or Outlook Calendar. New bookings, changes and cancellations show up on their own (calendar apps check every few hours; Google can take up to a day)."
            >
                <div className="flex gap-2">
                    <input readOnly value={s.feedUrl} aria-label="Calendar feed link" onFocus={e => e.currentTarget.select()}
                        className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs border" style={{ borderColor: BRAND.sand, backgroundColor: '#FAFAFA', color: BRAND.dark }} />
                    <button onClick={copy} className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold" style={{ backgroundColor: BRAND.dark, color: 'white' }}>
                        {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
                    </button>
                </div>
                <Steps items={[
                    ['Google Calendar', 'On a computer: Other calendars → + → From URL, paste the link, Add calendar.'],
                    ['Apple Calendar', 'iPhone: Settings → Calendar → Accounts → Add Account → Other → Add Subscribed Calendar.'],
                    ['Outlook', 'Add calendar → Subscribe from web, paste the link, Import.'],
                ]} />
                <label className="flex items-start justify-between gap-4 cursor-pointer">
                    <span>
                        <span className="block text-sm font-medium" style={{ color: BRAND.dark }}>Show client names</span>
                        <span className="block text-xs mt-0.5" style={{ color: BRAND.warm }}>Off: events show the service only, in case others can see your calendar.</span>
                    </span>
                    <Checkbox aria-label="Show client names" checked={s.showNames} disabled={busy === 'names'} onCheckedChange={(v: boolean) => run('names', () => setFeedNamesAction(!!v))} />
                </label>
                <div className="text-xs" style={{ color: BRAND.warm }}>
                    Anyone with this link can see your bookings. Shared it by mistake?{' '}
                    {confirmReset ? (
                        <>
                            <button onClick={() => { setConfirmReset(false); run('reset', resetFeedAction) }} className="font-semibold underline" style={{ color: '#C83737' }}>Yes, make a new link</button>
                            {' '}(the old one stops working; subscribe again with the new one) ·{' '}
                            <button onClick={() => setConfirmReset(false)} className="underline">Keep it</button>
                        </>
                    ) : (
                        <button onClick={() => setConfirmReset(true)} disabled={busy === 'reset'} className="font-semibold underline" style={{ color: BRAND.dark }}>Reset the link</button>
                    )}
                </div>
            </Section>

            <Section
                label="Block busy times from your calendar"
                caption="Paste your personal calendar's secret iCal address. Times you're busy there can't be booked. We only read when you're busy: titles and details aren't kept, and nothing is added to your calendar. Events marked free don't block."
            >
                {!s.growth ? (
                    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'rgba(201,151,74,0.08)', border: '1px solid rgba(201,151,74,0.2)' }}>
                        <Lock size={13} className="shrink-0" style={{ color: BRAND.gold }} />
                        <p className="text-xs flex-1" style={{ color: BRAND.warm }}>Blocking busy times from your personal calendar is part of the Growth plan.</p>
                        <button onClick={() => openUpgrade()} className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg" style={{ backgroundColor: BRAND.red, color: 'white' }}>Upgrade →</button>
                    </div>
                ) : (
                    <>
                        <div className="flex gap-2">
                            <input value={url} onChange={e => setUrl(e.target.value)} aria-label="Personal calendar address" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
                                className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs border" style={{ borderColor: BRAND.sand, backgroundColor: '#FAFAFA', color: BRAND.dark }} />
                            <button onClick={() => run('save', () => saveImportUrlAction(url))} disabled={!!busy || url.trim() === s.importUrl}
                                className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50" style={{ backgroundColor: BRAND.dark, color: 'white' }}>
                                {busy === 'save' ? 'Connecting…' : s.importUrl && !url.trim() ? 'Disconnect' : 'Connect'}
                            </button>
                        </div>
                        {status && (
                            <div className="flex items-center justify-between gap-3">
                                <p role="status" className="text-xs" style={{ color: status.ok ? '#16a34a' : '#C83737' }}>{status.text}</p>
                                <button onClick={() => run('refresh', refreshImportAction)} disabled={!!busy} className="shrink-0 flex items-center gap-1 text-xs font-medium disabled:opacity-50" style={{ color: BRAND.dark }}>
                                    <RefreshCw size={12} className={busy === 'refresh' ? 'animate-spin' : ''} /> Check now
                                </button>
                            </div>
                        )}
                        {s.importUrl && (
                            <button onClick={() => { setUrl(''); run('save', () => saveImportUrlAction('')) }} disabled={!!busy} className="text-xs underline" style={{ color: BRAND.warm }}>
                                Disconnect this calendar
                            </button>
                        )}
                        <Steps items={[
                            ['Google Calendar', 'On a computer: Settings → your calendar → Integrate calendar → copy "Secret address in iCal format".'],
                            ['Apple (iCloud)', 'Calendar app on Mac: right-click the calendar → Share Calendar → Public Calendar → copy the link.'],
                            ['Outlook', 'Settings → Calendar → Shared calendars → Publish a calendar → copy the ICS link.'],
                        ]} />
                    </>
                )}
            </Section>
        </div>
    )
}
