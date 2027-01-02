// What the website's /api/mobile/v1 sends. Keep in step with src/features/mobile there.

export type Action = 'accept' | 'decline' | 'confirm' | 'send-confirmation' | 'payment-link' | 'payment-qr' | 'complete' | 'no-show' | 'reschedule' | 'cancel' | 'refund'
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
  priceCents: number
  minutes: number
  photoUrl: string | null
  addons: { id: string; name: string; priceCents: number }[]
  styleOptions: StyleOptions | null
}

export type PaymentQr = { paid: true } | { paid: false; url: string; amountCents: number }
export type RefundSummary = { totalRefundable: number; totalRefunded: number; cashPaid: number; disputed: boolean; policy: { lines: string[]; suggestedCents: number | null; basis: string } | null }
