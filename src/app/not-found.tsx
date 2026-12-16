import Link from 'next/link'
import { absoluteUrl } from '@/lib/siteUrl'

const SERIF = 'var(--font-fraunces, "Fraunces", "Times New Roman", serif)'

export const metadata = {
    title: 'Page Not Found',
}

// Absolute links: this page also answers on stylist subdomains
// (kayla.afroallure.co/missing), where a relative /pricing would stay on that host.
const POPULAR = [
    { href: '/for-businesses', label: 'For businesses' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/features/scheduling', label: 'Scheduling' },
    { href: '/features/website-builder', label: 'Website builder' },
    { href: '/features/payments', label: 'Payments' },
    { href: '/support', label: 'Support' },
]

export default function NotFound() {
    return (
        <main className="bg-white min-h-screen flex items-center justify-center px-4" style={{ fontFamily: 'Inter, sans-serif' }}>
            <div className="max-w-md text-center">
                <p className="text-xs uppercase tracking-widest text-[#A09790] mb-3">404</p>
                <h1 style={{ fontFamily: SERIF }} className="text-4xl text-[#1A1818] mb-3">
                    We couldn&rsquo;t find that page
                </h1>
                <p className="text-[15px] leading-relaxed text-[#6F6863] mb-8">
                    The page you&rsquo;re looking for doesn&rsquo;t exist or may have moved.
                </p>
                <Link
                    href={absoluteUrl('/')}
                    className="inline-block rounded-xl px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                    style={{ backgroundColor: '#FC6161', color: '#FFFFFF' }}
                >
                    Back to home
                </Link>
                <nav aria-label="Popular pages" className="mt-10">
                    <p className="text-xs uppercase tracking-widest text-[#A09790] mb-3">Or try one of these</p>
                    <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
                        {POPULAR.map(l => (
                            <li key={l.href}>
                                <Link href={absoluteUrl(l.href)} className="text-[#1A1818] underline underline-offset-4 hover:opacity-70">{l.label}</Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
        </main>
    )
}
