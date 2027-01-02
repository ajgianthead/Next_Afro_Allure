'use client'

import { useState } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { acceptBookingRequestAction, declineBookingRequestAction } from '../server/actions'

/**
 * Accept / Decline for one booking request. Declining asks first, with an
 * optional note to the client. Used in the appointment window and on the
 * dashboard.
 */
export function RequestActions({ appointmentId, clientName, onAnswered }: {
    appointmentId: string
    clientName: string
    onAnswered: (outcome: 'accepted' | 'declined') => void
}) {
    const [declining, setDeclining] = useState(false)
    const [note, setNote] = useState('')
    const [busy, setBusy] = useState<'accept' | 'decline' | null>(null)
    const [error, setError] = useState<string | null>(null)

    const answer = async (kind: 'accept' | 'decline') => {
        setBusy(kind)
        setError(null)
        const res = await (kind === 'accept' ? acceptBookingRequestAction(appointmentId) : declineBookingRequestAction(appointmentId, note))
            .catch(() => ({ ok: false as const, error: 'Something went wrong. Check your connection and try again.' }))
        setBusy(null)
        if (!res.ok) { setError(res.error); return }
        toast.success(kind === 'accept' ? `Booked. ${clientName} has been told.` : `Declined. ${clientName} has been told.`)
        onAnswered(kind === 'accept' ? 'accepted' : 'declined')
    }

    return (
        <div className="flex w-full flex-col gap-3">
            {error && (
                <p role="alert" className="rounded-xl px-3 py-2.5 text-sm" style={{ backgroundColor: 'rgba(252,97,97,0.08)', color: '#DC2626' }}>{error}</p>
            )}
            {declining ? (
                <>
                    <label className="flex flex-col gap-1.5 text-sm" style={{ color: '#1A1818' }}>
                        <span>Add a note for {clientName} <span style={{ color: '#6F6863' }}>(optional)</span></span>
                        <textarea
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            maxLength={500}
                            rows={3}
                            placeholder="Sorry, I’m fully booked that day. Saturday is open!"
                            className="w-full resize-none rounded-xl px-3 py-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#C9974A] sm:text-sm"
                            style={{ border: '1px solid #E8E2D6', backgroundColor: '#FAF7F2' }}
                        />
                    </label>
                    <div className="flex gap-2">
                        <button
                            type="button" disabled={!!busy} onClick={() => { setDeclining(false); setError(null) }}
                            className="h-11 flex-1 rounded-full text-sm font-medium transition-colors hover:bg-[#F0EBE3] disabled:opacity-50"
                            style={{ border: '1px solid #E8E2D6', color: '#1A1818' }}
                        >
                            Go back
                        </button>
                        <button
                            type="button" disabled={!!busy} onClick={() => answer('decline')}
                            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-opacity hover:opacity-80 disabled:opacity-50"
                            style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                        >
                            {busy === 'decline' && <Loader2 size={14} className="animate-spin" />}
                            Decline request
                        </button>
                    </div>
                </>
            ) : (
                <div className="flex gap-2">
                    <button
                        type="button" disabled={!!busy} onClick={() => setDeclining(true)}
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors hover:bg-[#F0EBE3] disabled:opacity-50"
                        style={{ border: '1px solid #E8E2D6', color: '#1A1818', backgroundColor: '#FFFFFF' }}
                    >
                        <X size={15} /> Decline
                    </button>
                    <button
                        type="button" disabled={!!busy} onClick={() => answer('accept')}
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-opacity hover:opacity-85 disabled:opacity-50"
                        style={{ backgroundColor: '#0F0E0E', color: '#FFFFFF' }}
                    >
                        {busy === 'accept' ? <Loader2 size={14} className="animate-spin" /> : <Check size={15} />}
                        Accept
                    </button>
                </div>
            )}
        </div>
    )
}
