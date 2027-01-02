import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import Link from 'next/link'

export const metadata: Metadata = pageMetadata({
    title: 'Terms of Service',
    description: 'The terms for using AfroAllure, the booking and payments platform for beauty professionals and their clients.',
    path: '/terms',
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

export default function TermsOfServicePage() {
    return (
        <main className="bg-white min-h-screen">
            <div className="max-w-3xl mx-auto px-6 py-16" style={{ fontFamily: 'Inter, sans-serif' }}>
                <p className="text-xs uppercase tracking-widest text-[#A09790] mb-3">Legal</p>
                <h1 style={{ fontFamily: SERIF }} className="text-4xl text-[#1A1818] mb-2">Terms of Service</h1>
                <p className="text-sm text-[#6F6863] mb-10">Effective January 1, 2027</p>

                <p className="text-[15px] leading-relaxed text-[#3A3634]">
                    These Terms of Service (&ldquo;Terms&rdquo;) govern your use of the AfroAllure platform, operated by AfroAllure LLC
                    (&ldquo;AfroAllure,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo;). AfroAllure is a B2B software-as-a-service platform built for Black
                    beauty professionals to manage bookings, clients, and payments. By creating an account, you agree to these Terms.
                    Clients who book with a business through AfroAllure agree to Section 12.
                </p>

                <Section title="1. Eligibility">
                    <p>You must be at least 18 years old to create an AfroAllure account or use the Services.</p>
                </Section>

                <Section title="2. Subscription Plans">
                    <p>
                        AfroAllure offers a free Starter plan and a paid Growth plan. Growth costs $35 per month or $350 per
                        year. New accounts start on the Starter plan. The first time you subscribe to Growth, monthly or yearly,
                        you get a free 30-day trial that does not require a payment method; if you have not added a payment
                        method by the end of the trial, the subscription pauses and the account moves back to Starter. Plan
                        features and pricing are described at checkout and in your account dashboard, and may change with
                        notice.
                    </p>
                </Section>

                <Section title="3. Platform Fee on Bookings">
                    <p>
                        Fees apply to each payment processed through the platform via Stripe Connect, including deposits,
                        balance payments, payment links and no-show fees, and depend on your plan at the time of the payment.
                        On the free Starter plan, AfroAllure charges a platform fee of 3.9% of the payment amount plus $0.30,
                        which includes card processing; there is no separate card processing fee, and no platform fee on the
                        tip portion of a payment. On the Growth plan, AfroAllure charges no platform fee: you pay only
                        Stripe&rsquo;s standard card processing fee (2.9% of the payment amount plus $0.30, including any tip),
                        passed through at cost with no markup. Growth pricing applies only while your Growth subscription is
                        active or in its trial; otherwise Starter pricing applies. Fees are deducted from the payout to your
                        connected Stripe account. Payments you collect in cash outside the platform, including payments you
                        mark as paid in cash, have no fees.
                    </p>
                    <p>
                        Standard payouts to your bank are free. Instant payouts are optional: each one costs 1.75% of the amount
                        paid out (minimum $1.00), deducted from that payout, and the fee is shown before you confirm it.
                    </p>
                </Section>

                <Section title="4. Your Booking Policies">
                    <p>
                        You choose your own deposits, refund and cancellation policy, no-show and late fees, booking agreements,
                        and scheduling rules. AfroAllure shows them to clients before they book, keeps a record of what each
                        client agreed to (the wording and the time), and applies them for you: for example, refunding a deposit
                        automatically, in full, in part, or as credit toward a future booking, when a client cancels within your
                        policy. You are responsible for making sure your policies, fees and agreements are lawful where you work,
                        accurate, and honored. Some options (such as tiered refunds, credit instead of cash, keeping a processing
                        fee on refunds, and late-cancellation fees) are part of the Growth plan; see{' '}
                        <Link href="/pricing" className="underline text-[#0F0E0E]">pricing</Link> for what each plan includes.
                    </p>
                    <p>
                        If you choose to approve bookings yourself, a client&rsquo;s request holds the time until you accept or
                        decline it. A request you don&rsquo;t answer within 24 hours, or before the appointment would start if that
                        is sooner, expires and the time opens again.
                    </p>
                </Section>

                <Section title="5. Cards Saved at Booking">
                    <p>
                        When you turn on no-show or late fees, the client&rsquo;s card is saved securely by Stripe when they book,
                        with their agreement to your fee policy. You may charge a saved card only as your policy described to the
                        client at the time of booking. You are responsible for disputes and chargebacks on your payments, and for
                        any refunds you choose to give.
                    </p>
                </Section>

                <Section title="6. Processing Fee Paid by Clients">
                    <p>
                        You may choose to add a processing fee to bookings, paid by the client. It applies to every booking
                        regardless of how the client pays (it is not a surcharge on card payments), it can&rsquo;t be more than
                        the card processing cost on that booking, and it is shown to the client before they book. Where the law
                        requires prices that include mandatory fees (for example in California), AfroAllure shows all-in prices.
                        You are responsible for making sure charging the fee is allowed where you work.
                    </p>
                </Section>

                <Section title="7. Deals, Rewards and Referrals">
                    <p>
                        Deals, loyalty rewards and referral discounts you offer are funded by you and come off the client&rsquo;s
                        price. One discount applies per booking: the one that saves the client the most. You agree to honor the
                        deals you publish for as long as they are shown as active.
                    </p>
                </Section>

                <Section title="8. Scheduling and Calendars">
                    <p>
                        AfroAllure works out the times clients can book from your hours, breaks, rest times, limits and other
                        scheduling rules. Your private calendar feed link shows your bookings to anyone who has it, so keep it to
                        yourself; you can reset it at any time. If you connect a personal calendar, AfroAllure reads only when you
                        are busy (start and end times), not event titles or details, and never changes that calendar. Calendar
                        apps and imports refresh on their own schedules, so changes may take time to appear; please check your
                        AfroAllure schedule for the latest bookings.
                    </p>
                </Section>

                <Section title="9. Messages to Your Clients">
                    <p>
                        AfroAllure sends appointment emails (and, on Growth, text messages) to your clients
                        for you: confirmations, changes, cancellations, reminders, payment links and rebooking reminders. Emails
                        come from an AfroAllure no-reply address. Texts go only to clients who opted in when booking, start with
                        your business name, and include opt-out instructions; see our{' '}
                        <Link href="/sms" className="underline text-[#0F0E0E]">Text Message Terms</Link>. On Growth you can write
                        your own wording. You are responsible for what you write: it must be accurate, lawful, about the
                        appointment, and must not include links, marketing, or anything misleading. AfroAllure adds the links and
                        details itself and may decline wording that breaks these rules.
                    </p>
                </Section>

                <Section title="10. Text Messages on Growth">
                    <p>
                        Text messages are included with the Growth plan, up to a monthly number of texts (texts to you and to your
                        clients both count). Once the monthly limit is reached, texts stop until the next month and emails keep
                        going out. You can turn texts to your clients, or to yourself, off at any time.
                    </p>
                </Section>

                <Section title="11. Client Information">
                    <p>
                        You may use the client information you receive through AfroAllure only to serve those clients and run
                        your business, in line with applicable privacy law and our{' '}
                        <Link href="/privacy" className="underline text-[#0F0E0E]">Privacy Policy</Link>.
                    </p>
                </Section>

                <Section title="12. For Clients Who Book">
                    <p>
                        If you book an appointment with a business through AfroAllure, the business, not AfroAllure, provides the
                        service. You agree to the business&rsquo;s policies shown when you book (such as its deposit, refund and
                        cancellation policy, fees and agreements), and a record of what you agreed to is kept and emailed to you.
                        Some businesses approve bookings themselves: your booking is then a request, and isn&rsquo;t confirmed until
                        the business accepts it. Refunds and credits follow the business&rsquo;s policy. Questions about a service or a refund outside it are between you
                        and the business. Texts about your appointment are optional and covered by our{' '}
                        <Link href="/sms" className="underline text-[#0F0E0E]">Text Message Terms</Link>.
                    </p>
                </Section>

                <Section title="13. No Guarantee of Bookings or Revenue">
                    <p>
                        AfroAllure provides tools to help you manage and grow your business. We do not guarantee any specific number
                        of bookings, amount of revenue, or business outcome from using the Services.
                    </p>
                </Section>

                <Section title="14. Your Business, Your Taxes">
                    <p>
                        You are solely responsible for determining, collecting, reporting, and remitting any taxes applicable to your
                        own business and the services you sell through AfroAllure.
                    </p>
                </Section>

                <Section title="15. Limitation of Liability">
                    <p>
                        To the maximum extent permitted by law, AfroAllure is not liable for any indirect, incidental, special, or
                        consequential damages, and our total liability to you for any claim arising from these Terms or the Services
                        will not exceed the fees you paid to AfroAllure in the 12 months preceding the claim.
                    </p>
                </Section>

                <Section title="16. Copyright &amp; DMCA">
                    <p>
                        If you believe content on AfroAllure infringes your copyright, send a takedown notice to{' '}
                        <a href="mailto:dmca@afroallure.co" className="underline text-[#0F0E0E]">dmca@afroallure.co</a> with a
                        description of the work, the infringing material&rsquo;s location, and your contact information.
                    </p>
                </Section>

                <Section title="17. Governing Law &amp; Disputes">
                    <p>
                        These Terms are governed by the laws of the State of Florida, without regard to conflict-of-law principles.
                        Any dispute arising from these Terms or the Services will be resolved exclusively in the state or federal
                        courts located in Alachua County, Florida, and you consent to their jurisdiction.
                    </p>
                </Section>

                <Section title="18. Changes to These Terms">
                    <p>
                        We may update these Terms from time to time. Continued use of the Services after an update constitutes
                        acceptance of the revised Terms.
                    </p>
                </Section>

                <Section title="19. Contact Us">
                    <p>
                        Questions about these Terms? Contact us at{' '}
                        <a href="mailto:privacy@afroallure.co" className="underline text-[#0F0E0E]">privacy@afroallure.co</a>.
                        See also our <Link href="/privacy" className="underline text-[#0F0E0E]">Privacy Policy</Link>,{' '}
                        <Link href="/refunds" className="underline text-[#0F0E0E]">Refund Policy</Link> and{' '}
                        <Link href="/sms" className="underline text-[#0F0E0E]">Text Message Terms</Link>.
                    </p>
                    <p>AfroAllure LLC · Gainesville, FL 32608</p>
                </Section>
            </div>
        </main>
    )
}
