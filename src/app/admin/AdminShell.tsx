'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ADMIN } from './ui'
import { AfroAllureLogo } from '@/components/AfroAllureLogo'

const NAV = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/businesses', label: 'Businesses' },
    { href: '/admin/businesses/new', label: 'New business' },
    { href: '/admin/prospects', label: 'Sites before signup' },
    { href: '/admin/creators', label: 'Creators' },
    { href: '/admin/updates', label: 'What’s new' },
    { href: '/admin/support', label: 'Support' },
    { href: '/admin/feedback', label: 'Feedback' },
]

function isActive(pathname: string, href: string) {
    if (href === '/admin') return pathname === '/admin'
    if (href === '/admin/businesses') return pathname.startsWith('/admin/businesses') && pathname !== '/admin/businesses/new'
    return pathname.startsWith(href)
}

/** Sidebar layout for every admin page, with a badge when it isn't production. */
export function AdminShell({ envLabel, children }: { envLabel: string | null; children: React.ReactNode }) {
    const pathname = usePathname() ?? '/admin'
    const badge = envLabel && (
        <span title="Not production data" className="text-[10px] font-bold tracking-widest uppercase px-2 py-1 rounded whitespace-nowrap shrink-0" style={{ backgroundColor: `${ADMIN.gold}22`, color: ADMIN.gold }}>
            {envLabel}
        </span>
    )
    return (
        <div style={{ backgroundColor: ADMIN.bg, minHeight: '100vh', color: ADMIN.cream, fontFamily: 'Inter, sans-serif' }}>
            <nav className="lg:hidden flex items-center overflow-x-auto gap-1 px-3 py-2 sticky top-0 z-20" style={{ backgroundColor: ADMIN.bg, borderBottom: `1px solid ${ADMIN.border}` }}>
                {badge}
                {NAV.map(n => (
                    <Link key={n.href} href={n.href} className="text-xs px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
                        style={isActive(pathname, n.href) ? { backgroundColor: ADMIN.cream, color: ADMIN.bg } : { backgroundColor: ADMIN.card, color: ADMIN.cream }}>
                        {n.label}
                    </Link>
                ))}
            </nav>
            <div className="flex">
                <aside className="hidden lg:flex flex-col gap-1 sticky top-0 h-screen px-4 py-8 shrink-0" style={{ width: 210, borderRight: `1px solid ${ADMIN.border}` }}>
                    <Link href="/admin" className="mb-3 flex flex-col gap-1 px-3" aria-label="AfroAllure admin">
                        <AfroAllureLogo width={140} />
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: ADMIN.muted }}>Admin</span>
                    </Link>
                    {badge && <div className="px-3 mb-4">{badge}</div>}
                    {NAV.map(n => (
                        <Link key={n.href} href={n.href} className="text-sm px-3 py-2 rounded-lg transition-colors"
                            style={isActive(pathname, n.href) ? { backgroundColor: ADMIN.card, color: ADMIN.cream } : { color: ADMIN.muted }}>
                            {n.label}
                        </Link>
                    ))}
                    <Link href="/dashboard" className="text-xs px-3 py-2 mt-auto" style={{ color: ADMIN.muted }}>← Back to dashboard</Link>
                </aside>
                <main className="flex-1 min-w-0 px-5 py-8 lg:px-10">{children}</main>
            </div>
        </div>
    )
}
