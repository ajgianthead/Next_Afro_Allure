// What the website's /api/mobile/v1 sends. Keep in step with src/features/mobile there.

export type Action = 'accept' | 'decline' | 'confirm' | 'send-confirmation' | 'deposit-paid' | 'payment-link' | 'payment-qr' | 'complete' | 'no-show' | 'reschedule' | 'cancel' | 'refund'
export type Status = 'PENDING' | 'PROCESSING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' | 'INCOMPLETE' | 'DENIED' | 'REFUNDED'

export type Account = {
  email: string | null
  business: { id: string; name: string; bookingUrl: string; timezone: string }
  features: { payments: boolean; analytics: boolean; loyalty: boolean; deposits: boolean }
  needsTerms: boolean
  minAppVersion: string
}

export type Appointment = {
  id: string
  start: string
  end: string
  status: Status
  service: string
  client: { firstName: string; lastName: string }
  balanceCents: number
  paid: boolean
  depositPaid: boolean
  /** Set while it's a booking request waiting for an answer. */
  requestExpiresAt: string | null
}

export type AppointmentDetail = Omit<Appointment, 'client'> & {
  client: { firstName: string; lastName: string; email: string; phone: string }
  options: string
  addons: { name: string; priceCents: number }[]
  totalCents: number
  depositCents: number
  paidCents: number
  tipCents: number
  refundedCents: number
  createdAt: string
  actions: Action[]
}

export type Client = { id: string; firstName: string; lastName: string; email: string | null; phone: string | null }
export type ClientDetail = Client & { appointments: Appointment[] }

export type StyleOptions = {
  labels?: { size: string; length: string; supplies: string }
  sizes: { id: string; label: string }[]
  lengths: { id: string; label: string }[]
  grid: Record<string, { price: number; extraMinutes: number; available: boolean }>
  hair: { mode: 'none' | 'included' | 'optional' | 'client_brings'; price: number; note: string }
}

export type Service = {
  id: string
  name: string
  description: string
  category: string | null
  priceCents: number
  minutes: number
  photoUrl: string | null
  addons: { id: string; name: string; priceCents: number }[]
  styleOptions: StyleOptions | null
}

/** [start, end] in minutes from midnight; an end of 1440 is midnight. */
export type Span = [number, number]
export type Hours = {
  id: string
  name: string
  /** Monday first. */
  week: { working: boolean; hours: Span[]; breaks: Span[] }[]
  /** Dates that differ. Null means the usual; no hours means a day off. */
  dates: { date: string; hours: Span[] | null; breaks: Span[] | null }[]
}

export type Openings = {
  days: { date: string; times: string[] }[]
  services: string
  link: string
  caption: string
  look: { background: string; text: string; accent: string; logoUrl: string | null }
}

export type Earnings = {
  availableCents: number
  pendingCents: number
  monthCents: number
  monthIsMore: boolean
  nextPayout: { date: string; cents: number } | null
  payments: { id: string; appointmentId: string | null; name: string; what: string; at: string; cents: number; refundedCents: number }[]
  payouts: { id: string; date: string; cents: number; status: 'paid' | 'pending' | 'in_transit' | 'canceled' | 'failed'; last4: string | null }[]
}

export type AlertChoices = { bookings: boolean; changes: boolean; payments: boolean; waitlist: boolean }
export type Notifications = {
  unread: number
  items: { id: string; title: string; body: string; kind: keyof AlertChoices; at: string; read: boolean; appointmentId: string | null }[]
}

export type PaymentQr = { paid: true } | { paid: false; url: string; amountCents: number }
export type RefundSummary = { totalRefundable: number; totalRefunded: number; cashPaid: number; disputed: boolean; policy: { lines: string[]; suggestedCents: number | null; basis: string } | null }
