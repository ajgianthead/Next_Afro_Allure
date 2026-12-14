'use client'

import {
    ConnectBalances,
    ConnectPayments,
    ConnectPayoutsList,
} from '@stripe/react-connect-js'
import { INSTANT_PAYOUT_FEE_LABEL } from '@/lib/fees'

function SectionCard({ label, children, className }: { label?: string; children: React.ReactNode; className?: string }) {
    return (
        <div
            className={`w-full rounded-2xl overflow-hidden ${className ?? ''}`}
            style={{ border: '1px solid #E8E2D6', backgroundColor: '#FFFFFF' }}
        >
            {label && (
                <div className="px-5 pt-4 pb-3" style={{ borderBottom: '1px solid #F0EBE3' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: '#6F6863' }}>
                        {label}
                    </p>
                </div>
            )}
            <div className="p-4 sm:p-5">{children}</div>
        </div>
    )
}

export function EarningsTab() {
    return (
        <div className="flex gap-3 flex-col pb-6 mt-3">
            <SectionCard>
                <ConnectBalances />
                <p className="text-xs mt-3" style={{ color: '#6F6863' }}>
                    Standard payouts to your bank are free and usually arrive in 2 business days. Instant payouts
                    typically arrive within 30 minutes, any day of the week, for {INSTANT_PAYOUT_FEE_LABEL} of the amount.
                </p>
            </SectionCard>

            {/* No net volume chart: Stripe's reporting chart isn't available in this version of Connect
                (it rendered an empty box). Revenue over time is on the Analytics page. */}
            <SectionCard label="Recent Payments">
                <ConnectPayments />
            </SectionCard>

            <SectionCard label="Payout History">
                <ConnectPayoutsList />
            </SectionCard>
        </div>
    )
}
