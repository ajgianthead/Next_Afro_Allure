// Shared look for the admin pages (dark, like the original dashboard).
import Link from 'next/link'

export const ADMIN = {
    serif: 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)',
    bg: '#0F0E0E',
    card: '#15130F',
    field: '#1A1714',
    border: '#2C2822',
    cream: '#FAF7F2',
    muted: '#9A9088',
    red: '#FC6161',
    gold: '#C9974A',
    green: '#4ADE80',
    blue: '#5B9BD5',
} as const

export function PageTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h1 style={{ fontFamily: ADMIN.serif, color: ADMIN.cream, fontSize: 30 }}>{children}</h1>
            {action}
        </div>
    )
}

export function Card({ title, children, className = '' }: { title?: string; children: React.ReactNode; className?: string }) {
    return (
        <div className={`rounded-xl p-4 flex flex-col gap-3 min-w-0 ${className}`} style={{ backgroundColor: ADMIN.card, border: `1px solid ${ADMIN.border}` }}>
            {title && <h2 className="text-xs uppercase tracking-widest" style={{ color: ADMIN.muted }}>{title}</h2>}
            {children}
        </div>
    )
}

export function Pill({ children, color }: { children: React.ReactNode; color: string }) {
    return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap uppercase tracking-wide" style={{ backgroundColor: `${color}22`, color }}>
            {children}
        </span>
    )
}

export function ButtonLink({ href, children, primary }: { href: string; children: React.ReactNode; primary?: boolean }) {
    return (
        <Link href={href} className="text-sm px-3.5 py-2 rounded-lg font-medium whitespace-nowrap"
            style={primary ? { backgroundColor: ADMIN.red, color: '#fff' } : { backgroundColor: ADMIN.field, color: ADMIN.cream, border: `1px solid ${ADMIN.border}` }}>
            {children}
        </Link>
    )
}

export const buttonStyle = (primary = false): React.CSSProperties => primary
    ? { backgroundColor: ADMIN.red, color: '#fff' }
    : { backgroundColor: ADMIN.field, color: ADMIN.cream, border: `1px solid ${ADMIN.border}` }

export const inputStyle: React.CSSProperties = { backgroundColor: ADMIN.field, border: `1px solid ${ADMIN.border}`, color: ADMIN.cream }

export function fmtDate(iso: string | null | undefined) {
    return iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
}

export function money(cents: number) {
    return `$${Math.round(cents / 100).toLocaleString()}`
}

/** Status of a business's plan, for a pill. */
export function planPill(status: string | null): { label: string; color: string } {
    if (status === 'lifetime') return { label: 'Creator', color: ADMIN.gold }
    if (status === 'active') return { label: 'Growth', color: ADMIN.green }
    if (status === 'trialing') return { label: 'Trial', color: ADMIN.blue }
    if (status === 'complimentary') return { label: 'Free Growth', color: ADMIN.blue }
    if (status === 'past_due') return { label: 'Payment failed', color: ADMIN.red }
    if (status === 'canceled') return { label: 'Churned', color: ADMIN.red }
    return { label: 'Starter', color: ADMIN.muted }
}

/** Where an admin-created account is in the hand-over, or null for self sign-ups. */
export function handoverPill(row: { account_source: string | null; invited_at: string | null; claimed_at: string | null; claim_expired_at?: string | null }): { label: string; color: string } | null {
    if (row.account_source !== 'admin') return null
    if (row.claimed_at) return { label: 'Claimed', color: ADMIN.green }
    if (row.claim_expired_at) return { label: 'Expired', color: ADMIN.red }
    if (row.invited_at) return { label: 'Invited', color: ADMIN.gold }
    return { label: 'Not invited', color: ADMIN.muted }
}
