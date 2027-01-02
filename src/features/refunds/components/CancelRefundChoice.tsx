'use client'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'

export interface CancelRefundValue {
    refund: 'full' | 'keep'
    reason: string
}

export const CANCEL_REFUND_DEFAULT: CancelRefundValue = { refund: 'full', reason: '' }

/** The choice is complete (keeping the payment needs a reason). */
export const cancelRefundReady = (v: CancelRefundValue) => v.refund === 'full' || v.reason.trim().length >= 3

/** Paid online and not refunded yet (cents), for a calendar event. */
export function eventPaidOnlineCents(e: { hasOnlinePayment: boolean; paidAmount: number; refundedAmount: number; tipCents?: number; servicePaidType?: string | null; paidDeposit: boolean; depositPrice: number; depositInPerson?: boolean }): number {
    if (!e.hasOnlinePayment) return 0
    // A deposit paid to the business directly can't go back to a card.
    const online = e.servicePaidType === 'CASH'
        ? (e.paidDeposit && !e.depositInPerson ? e.depositPrice : 0)
        : Number(e.paidAmount ?? 0) + Number(e.tipCents ?? 0) - (e.depositInPerson ? e.depositPrice : 0)
    return Math.max(0, online - Number(e.refundedAmount ?? 0))
}

const fmt = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)

/**
 * When the business cancels an appointment the client paid for online: the
 * client gets everything back, unless the business keeps it and says why
 * (the reason is recorded and sent to the client).
 */
export function CancelRefundChoice({ paidCents, value, onChange }: { paidCents: number; value: CancelRefundValue; onChange: (v: CancelRefundValue) => void }) {
    if (paidCents <= 0) return null
    const option = (refund: CancelRefundValue['refund'], title: string, help: string) => {
        const on = value.refund === refund
        return (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl p-3" style={{ border: `${on ? 2 : 1}px solid ${on ? INK : LINE}` }}>
                <input type="radio" name="cancel-refund" checked={on} onChange={() => onChange({ ...value, refund })} className="mt-1" style={{ accentColor: INK }} />
                <span>
                    <span className="block text-sm font-medium" style={{ color: INK }}>{title}</span>
                    <span className="block text-xs" style={{ color: MUTED }}>{help}</span>
                </span>
            </label>
        )
    }
    return (
        <div className="flex flex-col gap-2" data-testid="cancel-refund-choice">
            {option('full', `Refund ${fmt(paidCents)} to the client`, 'Recommended. When you cancel, clients get back everything they paid online.')}
            {option('keep', 'Keep the payment', 'Only with a reason, e.g. the client asked you to cancel late. The client sees it.')}
            {value.refund === 'keep' && (
                <textarea
                    aria-label="Reason for keeping the payment"
                    rows={2}
                    maxLength={300}
                    value={value.reason}
                    onChange={e => onChange({ ...value, reason: e.target.value })}
                    placeholder="Reason (required)"
                    className="w-full resize-none"
                />
            )}
        </div>
    )
}
