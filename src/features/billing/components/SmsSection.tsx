'use client'

import { useEffect, useState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { getSmsStatus, updateSmsSettings, type SmsStatus } from '../server/smsActions'

const INK = '#1A1818'
const MUTED = '#6F6863'

/** Booking Settings → Reminders & messages: texts (part of Growth). */
export function SmsSection({ onUpgrade }: { onUpgrade: () => void }) {
    const [status, setStatus] = useState<SmsStatus | null>(null)
    const [saving, setSaving] = useState(false)
    const [clientTexts, setClientTexts] = useState(true)
    const [phone, setPhone] = useState('')
    const [businessTexts, setBusinessTexts] = useState(true)

    useEffect(() => {
        getSmsStatus().then(s => {
            setStatus(s)
            setClientTexts(s.clientTexts)
            setPhone(s.smsPhone ?? '')
            setBusinessTexts(s.smsBusinessTexts)
        }).catch(() => setStatus(null))
    }, [])

    const save = async () => {
        setSaving(true)
        const res = await updateSmsSettings({ clientTexts, smsPhone: phone, smsBusinessTexts: businessTexts })
            .catch(() => ({ ok: false as const, error: 'Could not save. Please try again.' }))
        if (res.ok) toast.success('Text settings saved.'); else toast.error(res.error)
        setSaving(false)
    }

    if (!status) return <Loader2 size={14} className="animate-spin" style={{ color: MUTED }} />

    if (!status.growth) {
        return (
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ backgroundColor: 'rgba(201,151,74,0.08)', border: '1px solid rgba(201,151,74,0.2)' }}>
                <Lock size={13} className="shrink-0" style={{ color: '#C9974A' }} />
                <p className="text-xs flex-1" style={{ color: MUTED }}>
                    Text reminders are part of the <strong style={{ color: INK }}>Growth plan</strong>, with {status.limit} texts a month included.
                </p>
                <button onClick={onUpgrade} className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg" style={{ backgroundColor: '#FC6161', color: 'white' }}>
                    Upgrade →
                </button>
            </div>
        )
    }

    if (!status.available) {
        return (
            <p className="text-xs" style={{ color: MUTED }}>
                <strong style={{ color: INK }}>Coming soon</strong> · {status.limit} texts a month, included with Growth. Reminders keep going out by email in the meantime.
            </p>
        )
    }

    const used = Math.min(status.sentThisMonth, status.limit)
    const pct = Math.round((used / status.limit) * 100)

    return (
        <div className="space-y-3" data-testid="sms-section">
            <p className="text-xs" style={{ color: MUTED }}>
                Included with Growth: {status.limit} texts a month for booking confirmations, reminders and payment links. Clients only get texts if they agree when they book.
            </p>
            <div>
                <div className="flex justify-between text-xs mb-1" style={{ color: MUTED }}>
                    <span>This month</span>
                    <span>{used} of {status.limit} texts</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: '#F0EBE3' }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: pct >= 90 ? '#FC6161' : '#0F0E0E' }} />
                </div>
                {used >= status.limit && <p className="text-xs mt-1" style={{ color: '#C83737' }}>Limit reached. Reminders go out by email until next month.</p>}
            </div>
            <label className="flex items-start justify-between gap-4 cursor-pointer">
                <span className="text-sm font-medium" style={{ color: INK }}>Text my clients</span>
                <Checkbox aria-label="Text my clients" checked={clientTexts} onCheckedChange={(v: boolean) => setClientTexts(!!v)} />
            </label>
            <label className="flex items-start justify-between gap-4 cursor-pointer">
                <span>
                    <span className="block text-sm font-medium" style={{ color: INK }}>Text me about new bookings and upcoming appointments</span>
                    <span className="block text-xs mt-0.5" style={{ color: MUTED }}>These count toward your {status.limit}.</span>
                </span>
                <Checkbox aria-label="Text me about bookings" checked={businessTexts} onCheckedChange={(v: boolean) => setBusinessTexts(!!v)} />
            </label>
            {businessTexts && (
                <div>
                    <label className="text-xs font-medium" style={{ color: INK }} htmlFor="sms-phone">Your mobile number</label>
                    <input id="sms-phone" type="tel" placeholder="(404) 555-0123" value={phone} onChange={e => setPhone(e.target.value)}
                        className="w-full mt-1 text-sm px-3 py-2 rounded-xl outline-none" style={{ border: '1px solid #E8E2D6', color: INK }} />
                </div>
            )}
            <Button onClick={save} disabled={saving} className="rounded-xl px-4" style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF', fontSize: '13px' }}>
                {saving && <Loader2 size={13} className="animate-spin mr-1.5" />}
                Save text settings
            </Button>
        </div>
    )
}
