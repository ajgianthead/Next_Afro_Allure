import * as React from 'react'
import { Section, Text } from '@react-email/components'

const box = {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E8E2D6',
    borderRadius: 12,
    padding: '18px 22px',
    margin: '0 0 24px 0',
} as const
const label = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 11, color: '#6F6863', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 8px 0' } as const
const line = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 14, color: '#3A3532', margin: '0 0 4px 0', lineHeight: 1.5 } as const

/** The business's cancellation & refund policy, in short lines. */
export function PolicyBlock({ policy }: { policy?: string[] | null }) {
    if (!policy?.length) return null
    return (
        <Section style={box}>
            <Text style={label}>Cancellations &amp; refunds</Text>
            {policy.map((l, i) => <Text key={i} style={line}>• {l}</Text>)}
        </Section>
    )
}

export interface AgreementCopy {
    text: string
    accepted: boolean
    required: boolean
}

/** A copy of what the client agreed to when booking (their record, E-SIGN). */
export function AgreementsBlock({ agreements, acceptedAt }: { agreements?: AgreementCopy[] | null; acceptedAt?: string | null }) {
    const shown = agreements?.filter(a => a.accepted) ?? []
    if (!shown.length) return null
    return (
        <Section style={{ ...box, backgroundColor: '#FAF7F2' }}>
            <Text style={label}>What you agreed to{acceptedAt ? ` (${acceptedAt})` : ''}</Text>
            {shown.map((a, i) => <Text key={i} style={{ ...line, fontSize: 12, color: '#6F6863' }}>✓ {a.text}</Text>)}
            <Text style={{ ...line, fontSize: 12, color: '#6F6863', margin: '8px 0 0 0' }}>Keep this email for your records.</Text>
        </Section>
    )
}
