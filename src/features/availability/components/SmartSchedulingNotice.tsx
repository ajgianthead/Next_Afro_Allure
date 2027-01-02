'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Sparkles, X } from 'lucide-react'

const KEY = 'aa_smart_scheduling_notice'

/** One-time note on the dashboard when smart scheduling turns on for everyone. */
export function SmartSchedulingNotice() {
    const [show, setShow] = useState(false)
    useEffect(() => {
        try { setShow(!localStorage.getItem(KEY)) } catch { setShow(false) }
    }, [])
    if (!show) return null
    const dismiss = () => {
        try { localStorage.setItem(KEY, '1') } catch { /* storage blocked */ }
        setShow(false)
    }
    return (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border bg-white px-4 py-3" style={{ borderColor: '#E8E2D6' }} role="status" data-testid="smart-scheduling-notice">
            <Sparkles size={16} className="mt-0.5 flex-none" style={{ color: '#C9974A' }} />
            <p className="text-sm" style={{ color: '#1A1818' }}>
                <strong>Smart scheduling is on.</strong> Clients no longer see start times that would leave gaps too small to book, so your days fit more appointments.
                You can add breaks, rest times and daily, weekly or monthly limits too.{' '}
                <Link href="/dashboard/booking-settings/scheduling" className="font-medium underline">Adjust in Scheduling</Link>
            </p>
            <button type="button" aria-label="Dismiss" onClick={dismiss} className="-mr-2 -mt-2 ml-auto grid size-10 flex-none place-items-center" style={{ color: "#6F6863" }}><X size={16} /></button>
        </div>
    )
}
