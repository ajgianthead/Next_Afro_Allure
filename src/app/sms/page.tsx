import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo/metadata'
import Link from 'next/link'

export const metadata: Metadata = pageMetadata({
    title: 'Text Message Terms',
    description: 'How AfroAllure appointment texts work: how clients opt in, what we send, how often, and how to stop or get help.',
    path: '/sms',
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

// Public opt-in and program description (also what carriers review for
// toll-free verification). Keep in step with the consent box in
// src/features/automatedBooking/components/ClientInfomation.tsx and with
// smsTemplates.help in src/lib/sms/templates.ts.
export default function SmsTermsPage() {
    return (
        <main className="bg-white min-h-screen">
            <div className="max-w-3xl mx-auto px-6 py-16" style={{ fontFamily: 'Inter, sans-serif' }}>
                <p className="text-xs uppercase tracking-widest text-[#A09790] mb-3">Legal</p>
                <h1 style={{ fontFamily: SERIF }} className="text-4xl text-[#1A1818] mb-2">Text Message Terms</h1>
                <p className="text-sm text-[#6F6863] mb-10">Effective January 1, 2027</p>

                <p className="text-[15px] leading-relaxed text-[#3A3634]">
                    AfroAllure LLC (&ldquo;AfroAllure&rdquo;) sends appointment text messages for the beauty professionals who
                    use AfroAllure to take bookings. This page explains how those texts work for clients and for businesses.
                </p>

                <Section title="1. Program name and what we send">
                    <p>
                        <strong>AfroAllure Appointment Texts.</strong> Texts are about an appointment you booked: a booking
                        confirmation, reminders before the appointment (for example 24 hours and 1 hour before), and a link to
                        pay your balance. Every text starts with the business&rsquo;s name and ends with &ldquo;Reply STOP to opt
                        out.&rdquo; Businesses can write the wording of their own texts, but AfroAllure adds the links, the
                        business name and the opt-out line, and links typed by a business are not allowed. We do not send
                        marketing or promotional texts, and we never sell or share your number for marketing.
                    </p>
                    <p>
                        Businesses that use AfroAllure can also choose to get texts about their own new bookings and upcoming
                        appointments, sent to the number they enter in their settings.
                    </p>
                </Section>

                <Section title="2. How you opt in">
                    <p>
                        When you book online, the booking form shows an unchecked box that reads: &ldquo;Text me about this
                        appointment (sent by AfroAllure for this business): confirmation, reminders and payment link. Message
                        frequency varies. Optional, not needed to book. Msg &amp; data rates may apply. Reply HELP for help, STOP
                        to opt out.&rdquo; You only get texts if you check that box and enter your mobile number. Checking it is
                        never required to book.
                    </p>
                    <p>
                        A business adding its own number in its AfroAllure settings, with the option to get booking texts
                        turned on, is how a business opts in to its own texts.
                    </p>
                </Section>

                <Section title="3. How often">
                    <p>
                        Message frequency varies with your appointments, usually up to 4 texts per appointment (a
                        confirmation, up to two reminders and a payment link). Message and data rates may apply.
                    </p>
                </Section>

                <Section title="4. Stop or get help">
                    <p>
                        Reply <strong>STOP</strong> to any text to stop all texts from AfroAllure to your number; you&rsquo;ll get
                        one text confirming it. Reply <strong>START</strong> to turn them back on. Reply <strong>HELP</strong> for
                        help, or email <a href="mailto:support@afroallure.co" className="underline text-[#0F0E0E]">support@afroallure.co</a>.
                    </p>
                    <p>Carriers are not liable for delayed or undelivered messages.</p>
                </Section>

                <Section title="5. Your information">
                    <p>
                        Your mobile number and your choice to get texts are kept with your appointment and used only to send the
                        texts described here. Our <Link href="/privacy" className="underline text-[#0F0E0E]">Privacy Policy</Link>{' '}
                        explains how we handle your information. Mobile opt-in data and consent are not shared with or sold to
                        third parties or affiliates for marketing. Texts are delivered through our messaging provider, Twilio.
                    </p>
                </Section>

                <Section title="6. More">
                    <p>
                        These text terms are part of our <Link href="/terms" className="underline text-[#0F0E0E]">Terms of Service</Link>.
                        Questions? Email <a href="mailto:support@afroallure.co" className="underline text-[#0F0E0E]">support@afroallure.co</a>.
                    </p>
                    <p>AfroAllure LLC · Gainesville, FL 32608</p>
                </Section>
            </div>
        </main>
    )
}
