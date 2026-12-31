import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import Link from 'next/link'

export const metadata: Metadata = pageMetadata({
    title: 'Refund Policy',
    description: 'How refunds work for AfroAllure subscriptions, annual plans, booking fees and appointments, and how to request one.',
    path: '/refunds',
})

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-2 mt-8">
            <h2 style={{ fontFamily: SERIF }} className="text-xl text-[#1A1818]">{title}</h2>
            <div className="text-[15px] leading-relaxed text-[#3A3634] flex flex-col gap-3">{children}</div>
        </section>
    )
}

export default function RefundPolicyPage() {
    return (
        <main className="bg-white min-h-screen">
            <div className="max-w-3xl mx-auto px-6 py-16" style={{ fontFamily: 'Inter, sans-serif' }}>
                <p className="text-xs uppercase tracking-widest text-[#A09790] mb-3">Legal</p>
                <h1 style={{ fontFamily: SERIF }} className="text-4xl text-[#1A1818] mb-2">Refund Policy</h1>
                <p className="text-sm text-[#6F6863] mb-10">Effective January 1, 2027</p>

                <Section title="1. Subscription Fees">
                    <p>
                        Subscription fees are non-refundable once your subscription period has started, except that you may
                        request a full refund within 48 hours of being charged by contacting billing.
                    </p>
                </Section>

                <Section title="2. Annual Plans">
                    <p>
                        If you subscribe to an annual plan and cancel within the first 30 days, we will issue a pro-rated refund
                        for the unused portion of your subscription term.
                    </p>
                </Section>

                <Section title="3. Booking Transaction Fees">
                    <p>
                        The fees taken from booking payments (on Starter, the 3.9% + $0.30 platform fee; on Growth, the card
                        processing fee of 2.9% + $0.30 passed through at cost) are non-refundable once a payment has been
                        processed, regardless of whether the underlying appointment is later cancelled or refunded by you to
                        your client. Stripe does not return its processing fee on refunds.
                    </p>
                </Section>

                <Section title="4. Add-Ons">
                    <p>
                        The SMS Reminders add-on is billed with your Growth subscription and follows the same refund terms as the
                        subscription (Sections 1 and 2). Texts already sent are not refunded.
                    </p>
                </Section>

                <Section title="5. Refunds for Appointments (Clients)">
                    <p>
                        Deposits and payments for appointments go to the business you booked with, and refunds follow that
                        business&rsquo;s cancellation and refund policy, which is shown before you book and included in your
                        confirmation email. When you cancel through AfroAllure within the policy, the refund (or credit toward a
                        future booking, if that is the business&rsquo;s policy) is applied automatically to your original payment
                        method. Depending on the policy, a business may keep part of a payment, a processing fee, or a
                        late-cancellation fee, as stated when you booked. Card refunds usually take 5 to 10 business days to
                        appear. For anything outside the policy, contact the business directly.
                    </p>
                    <p>
                        If a business charged a processing fee on your booking, it is refunded along with the rest of the payment
                        unless the business&rsquo;s policy says it is kept.
                    </p>
                </Section>

                <Section title="6. How to Request a Refund">
                    <p>
                        To request a refund, email{' '}
                        <a href="mailto:billing@afroallure.co" className="underline text-[#0F0E0E]">billing@afroallure.co</a>{' '}
                        within 48 hours of the charge in question, including your account email and the date of the charge.
                    </p>
                    <p>
                        See also our <Link href="/terms" className="underline text-[#0F0E0E]">Terms of Service</Link> for how
                        the platform fee is calculated.
                    </p>
                    <p>AfroAllure LLC · Gainesville, FL 32608</p>
                </Section>
            </div>
        </main>
    )
}
