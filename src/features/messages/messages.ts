// Custom wording for the emails and texts clients get (Growth). Pure module:
// used by the settings page, the app's senders and Trigger.dev tasks.
//
// What a business can change is the message's own words (the email's opening
// paragraph, the text's sentence). What it can't: links and buttons
// (reschedule, cancel, pay, book), the appointment details block, the sender
// (AfroAllure's noreply address, no reply-to) and, on texts, the business
// name in front and "Reply STOP to opt out." at the end. Links typed into the
// wording are refused, so a client only ever taps AfroAllure's own links.

export type MessageType = 'confirmation' | 'reminder' | 'reschedule' | 'cancellation' | 'paymentLink' | 'rebook'

export interface MessageDef {
    type: MessageType
    label: string
    when: string
    /** The email's default opening paragraph (with tags). */
    email: string
    /** The text's default sentence (with tags), when this message is also texted. */
    sms?: string
    /** No single appointment time to show ({date} and {time} aren't offered). */
    noTime?: boolean
}

export const MESSAGE_DEFS: MessageDef[] = [
    {
        type: 'confirmation', label: 'Booking confirmed', when: 'Right after a client books',
        email: "Hi {client first name}, you're all set with {business name}. We'll see you soon.",
        sms: "You're booked for {service} on {date} at {time}.",
    },
    {
        type: 'reminder', label: 'Appointment reminder', when: 'Before the appointment (the reminders you turn on above)',
        email: 'Hi {client first name}, just a reminder that you have an appointment with {business name} coming up. We\'ll see you soon.',
        sms: 'Reminder, your {service} is {date} at {time}.',
    },
    {
        type: 'reschedule', label: 'Appointment rescheduled', when: 'When an appointment moves',
        email: 'Hi {client first name}, your appointment with {business name} has been updated. Here are your new details.',
    },
    {
        type: 'cancellation', label: 'Appointment cancelled', when: 'When an appointment is cancelled',
        email: 'Hi {client first name}, your appointment with {business name} has been successfully cancelled.',
    },
    {
        type: 'paymentLink', label: 'Payment link', when: 'When you send a payment link',
        email: "Hi {client first name}, your appointment with {business name} is coming up. Complete your payment whenever you're ready.",
        sms: 'Pay for your {service} here:',
    },
    {
        type: 'rebook', label: 'Time to rebook', when: 'Weeks after a visit (the rebooking reminder on each service)',
        email: "Hi {client first name}, it's been a little while since your last {service} with {business name}.",
        noTime: true,
    },
]

export const MESSAGE_TAGS = ['{client first name}', '{service}', '{date}', '{time}', '{business name}'] as const

export interface MessageValues {
    clientFirstName: string
    service: string
    date: string
    time: string
    businessName: string
}

export type CustomMessages = Partial<Record<MessageType, { email?: string; sms?: string }>>

export const EMAIL_MAX = 600
export const SMS_MAX = 100

const TYPES = new Set(MESSAGE_DEFS.map(d => d.type))

/** account_settings.messages, cleaned. */
export function parseCustomMessages(raw: unknown): CustomMessages {
    const out: CustomMessages = {}
    if (!raw || typeof raw !== 'object') return out
    for (const [type, v] of Object.entries(raw as Record<string, any>)) {
        if (!TYPES.has(type as MessageType) || !v || typeof v !== 'object') continue
        const email = typeof v.email === 'string' ? v.email.trim().slice(0, EMAIL_MAX) : ''
        const sms = typeof v.sms === 'string' ? v.sms.trim().replace(/\s+/g, ' ').slice(0, SMS_MAX) : ''
        if (email || sms) out[type as MessageType] = { ...(email ? { email } : {}), ...(sms ? { sms } : {}) }
    }
    return out
}

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|co|net|org|io|me|app|link|ly|us|info|biz)\b)/i

/** Why custom wording can't be saved, or null. */
export function messageProblem(text: string, channel: 'email' | 'sms'): string | null {
    const t = text.trim()
    if (!t) return null
    if (LINK.test(t)) return 'Leave links out: AfroAllure adds the booking, reschedule and pay links itself.'
    if (channel === 'sms' && t.length > SMS_MAX) return `Keep texts under ${SMS_MAX} characters.`
    if (channel === 'email' && t.length > EMAIL_MAX) return `Keep this under ${EMAIL_MAX} characters.`
    const unknown = (t.match(/\{[^}]*\}/g) ?? []).filter(tag => !(MESSAGE_TAGS as readonly string[]).includes(tag.toLowerCase()))
    if (unknown.length) return `Unknown tag ${unknown[0]}. Use ${MESSAGE_TAGS.join(', ')}.`
    return null
}

/** Fills in the tags. */
export function fillTags(text: string, v: MessageValues): string {
    return text.replace(/\{(client first name|service|date|time|business name)\}/gi, (_, tag: string) => {
        switch (tag.toLowerCase()) {
            case 'client first name': return v.clientFirstName || 'there'
            case 'service': return v.service
            case 'date': return v.date
            case 'time': return v.time
            default: return v.businessName
        }
    })
}

/** The business's email opening for a message, filled in; null = the default. */
export function customEmailIntro(messages: CustomMessages | null | undefined, type: MessageType, v: MessageValues, growth: boolean): string | null {
    const text = growth ? messages?.[type]?.email : undefined
    return text && !messageProblem(text, 'email') ? fillTags(text, v) : null
}

/** The business's text sentence, filled in; null = the default. */
export function customSmsText(messages: CustomMessages | null | undefined, type: MessageType, v: MessageValues, growth: boolean): string | null {
    const text = growth ? messages?.[type]?.sms : undefined
    return text && !messageProblem(text, 'sms') ? fillTags(text, v) : null
}

/** Sample values for previews. */
export const SAMPLE_VALUES: MessageValues = { clientFirstName: 'Bri', service: 'Silk Press', date: 'Fri, Jan 15', time: '2:00 PM', businessName: 'Your business' }
