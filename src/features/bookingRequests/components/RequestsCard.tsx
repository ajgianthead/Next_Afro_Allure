'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DateTime } from 'luxon'
import { Clock } from 'lucide-react'
import { describeSelectedOptions, type SelectedOptions } from '@/features/services/pricing'
import { timeLeftLabel } from '../requests'
import { RequestActions } from './RequestActions'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'
const SHOWN = 3
const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)

export interface RequestRow {
    id: string
    start: string
    end: string
    client_metadata: any
    service_data: any
    selected_options?: unknown
    amount_due: number
    approval_expires_at: string | null
}

/** Booking requests waiting for an answer, at the top of the dashboard. */
export function RequestsCard({ requests }: { requests: RequestRow[] }) {
    const router = useRouter()
    const [answered, setAnswered] = useState<string[]>([])
    const [all, setAll] = useState(false)
    // "Answer within…" depends on the clock, so it's filled in after mount.
    const [now, setNow] = useState<number | null>(null)
    useEffect(() => {
        setNow(Date.now())
        const t = setInterval(() => setNow(Date.now()), 60_000)
        return () => clearInterval(t)
    }, [])

    const open = requests.filter(r => !answered.includes(r.id))
    if (open.length === 0) return null

    return (
        <section aria-label="Booking requests" data-testid="booking-requests" className="rounded-2xl p-4 sm:p-5" style={{ backgroundColor: '#FAF7F2', border: '1px solid #E8E2D6' }}>
            <div className="mb-3 flex items-center gap-2">
                <h2 className="text-base font-semibold" style={{ color: '#1A1818' }}>Booking requests</h2>
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums" style={{ backgroundColor: '#FC6161', color: '#0F0E0E' }}>{open.length}</span>
            </div>
            <ul className="flex flex-col gap-3">
                {(all ? open : open.slice(0, SHOWN)).map(r => {
                    const start = DateTime.fromISO(r.start)
                    const name = `${r.client_metadata?.firstName ?? ''} ${r.client_metadata?.lastName ?? ''}`.trim() || 'A client'
                    const options = describeSelectedOptions((r.selected_options ?? null) as SelectedOptions | null)
                    return (
                        <li key={r.id} className="flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E2D6' }}>
                            <div className="flex min-w-0 flex-1 items-start gap-4">
                                <div className="w-11 shrink-0 text-center">
                                    <p className="text-xs" style={{ color: '#6F6863' }}>{start.toFormat('MMM')}</p>
                                    <p className="text-2xl leading-none" style={{ fontFamily: SERIF, color: '#1A1818' }}>{start.toFormat('d')}</p>
                                    <p className="mt-0.5 text-xs" style={{ color: '#6F6863' }}>{start.toFormat('ccc')}</p>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold" style={{ color: '#1A1818' }}>{name}</p>
                                    <p className="text-sm" style={{ color: '#1A1818' }}>{r.service_data?.name}{options ? ` · ${options}` : ''}</p>
                                    <p className="text-sm" style={{ color: '#6F6863' }}>
                                        {start.toFormat('h:mm a')} – {DateTime.fromISO(r.end).toFormat('h:mm a')} · {money(Number(r.amount_due ?? 0))}
                                    </p>
                                    {now && r.approval_expires_at && (
                                        <p className="mt-1 flex items-center gap-1 text-xs" style={{ color: '#8A5A12' }}>
                                            <Clock size={12} /> {timeLeftLabel(r.approval_expires_at, now)}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="sm:w-64">
                                <RequestActions
                                    appointmentId={r.id}
                                    clientName={r.client_metadata?.firstName || 'Your client'}
                                    onAnswered={() => { setAnswered(a => [...a, r.id]); router.refresh() }}
                                />
                            </div>
                        </li>
                    )
                })}
            </ul>
            {open.length > SHOWN && (
                <button type="button" onClick={() => setAll(v => !v)} className="mt-3 h-10 w-full rounded-full text-sm font-medium transition-colors hover:bg-[#F0EBE3]" style={{ color: '#1A1818' }}>
                    {all ? 'Show fewer' : `Show all ${open.length}`}
                </button>
            )}
        </section>
    )
}
