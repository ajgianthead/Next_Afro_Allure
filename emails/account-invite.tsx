import * as React from 'react'
import { Html, Head, Body, Container, Section, Row, Column, Text, Link, Preview } from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { SITE_URL as BASE_URL } from '../src/lib/siteUrl'

interface AccountInviteEmailProps {
    businessName: string
    setPasswordUrl: string
    /** The live booking site, when one is published. */
    siteUrl?: string | null
    /** "Friday, January 15": when the account comes down if they don't claim it. */
    claimBy?: string | null
}

const BODY = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, color: '#3A3532', margin: '0 0 16px 0', lineHeight: 1.6 }
const SMALL = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 13, color: '#6F6863', margin: '0 0 12px 0', lineHeight: 1.6 }

/** Sent from the admin to the owner of an account set up for them. */
export default function AccountInviteEmail({ businessName, setPasswordUrl, siteUrl, claimBy }: AccountInviteEmailProps) {
    return (
        <Html lang="en">
            <Head />
            <Preview>{`${businessName} is set up on AfroAllure. Set your password to take over.`}</Preview>
            <Body style={{ backgroundColor: '#FAF7F2', margin: 0, padding: '40px 0' }}>
                <Container style={{ maxWidth: 600, margin: '0 auto' }}>

                    <EmailHeader />

                    <Section style={{ backgroundColor: '#FFFFFF', borderRadius: '0 0 16px 16px' }}>
                        <Row>
                            <Column style={{ padding: '40px' }}>

                                <Text style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 30, color: '#1A1818', fontWeight: 'normal', margin: '0 0 16px 0', lineHeight: 1.2 }}>
                                    {siteUrl ? `${businessName} is live.` : `${businessName} is ready for you.`}
                                </Text>

                                <Text style={BODY}>
                                    We set up {businessName} on AfroAllure for you, as we talked about.
                                    {siteUrl ? <> Your booking site is at <Link href={siteUrl} style={{ color: '#1A1818' }}>{siteUrl.replace(/^https?:\/\//, '')}</Link>.</> : null}
                                </Text>
                                <Text style={BODY}>
                                    Set your password to take over the account. Then connect Stripe from your dashboard so deposits and payments reach your bank. It takes about five minutes.
                                </Text>
                                {claimBy && (
                                    <Text style={BODY}>
                                        It&apos;s yours free. Claim it by <strong>{claimBy}</strong> to keep it; after that we take it down.
                                    </Text>
                                )}

                                <Row>
                                    <Column style={{ textAlign: 'center', padding: '8px 0 8px 0' }}>
                                        <Link
                                            href={setPasswordUrl}
                                            style={{ display: 'inline-block', backgroundColor: '#1A1818', color: '#FAF7F2', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, fontWeight: 600, textDecoration: 'none', padding: '14px 28px', borderRadius: 999 }}
                                        >
                                            Set my password →
                                        </Link>
                                    </Column>
                                </Row>

                                <Text style={{ ...SMALL, margin: '24px 0 12px 0' }}>
                                    This link works once and expires after 24 hours. If it has expired, use &quot;Forgot password?&quot; on the sign-in page with this email address, or reply and we&apos;ll send a new one.
                                </Text>
                                <Text style={{ ...SMALL, fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace", fontSize: 12, wordBreak: 'break-all' }}>
                                    {setPasswordUrl}
                                </Text>
                                <Text style={{ ...SMALL, margin: 0 }}>
                                    If you didn&apos;t ask for this, reply to let us know and we&apos;ll delete the account.
                                </Text>

                            </Column>
                        </Row>
                    </Section>

                    <EmailFooter />

                </Container>
            </Body>
        </Html>
    )
}

AccountInviteEmail.PreviewProps = {
    businessName: 'Locs by Nia',
    setPasswordUrl: `${BASE_URL}/auth/confirm?token_hash=example&type=recovery&next=/set-password`,
    siteUrl: 'https://locsbynia.afroallure.co',
} satisfies AccountInviteEmailProps
