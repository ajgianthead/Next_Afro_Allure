// Sites made with the website builder, from SITE_SHOWCASE in ../media.ts.
// Empty spots show placeholders until six sites have been added.
import Image from 'next/image'
import { SITE_SHOWCASE } from '../media'
import { MediaPlaceholder } from './MediaPlaceholder'

const INK = '#1A1818'
const MUTED = '#6F6863'
const LINE = '#E8E2D6'
const WARM = '#FAF7F2'
const SERIF = "'Fraunces', 'Times New Roman', serif"
const SANS = "'Inter', system-ui, sans-serif"
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace"

const SPOTS = 6

export function SiteShowcase({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
    const sites = SITE_SHOWCASE.slice(0, SPOTS)
    const empty = Math.max(0, SPOTS - sites.length)
    return (
        <section className="aa-section" style={{ background: WARM, padding: '110px 56px', borderTop: `1px solid ${LINE}` }}>
            <div style={{ maxWidth: 1180, margin: '0 auto' }}>
                <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto 48px' }}>
                    <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: 'var(--acc)', marginBottom: 18, fontWeight: 600 }}>{eyebrow}</div>
                    <h2 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 'clamp(32px, 4vw, 52px)', lineHeight: 1.05, letterSpacing: '-.025em', margin: '0 0 16px', color: INK }}>{title}</h2>
                    <p style={{ fontFamily: SANS, fontSize: 16, color: MUTED, lineHeight: 1.55, margin: 0 }}>{body}</p>
                </div>
                <div className="aa-mkt-grid3">
                    {sites.map(site => {
                        const shot = (
                            <div style={{ position: 'relative', aspectRatio: '16 / 10', borderRadius: 16, overflow: 'hidden', background: '#F0EBE3', border: `1px solid ${LINE}`, boxShadow: '0 20px 40px rgba(15,14,14,.1)' }}>
                                <Image src={site.src} alt={`${site.name}: ${site.caption}`} fill sizes="(max-width: 720px) 100vw, 33vw" style={{ objectFit: 'cover', objectPosition: 'top' }} />
                            </div>
                        )
                        return (
                            <figure key={site.src} style={{ margin: 0 }}>
                                {site.href ? <a href={site.href} target="_blank" rel="noopener noreferrer">{shot}</a> : shot}
                                <figcaption style={{ fontFamily: SANS, fontSize: 14, color: INK, padding: '14px 4px 0' }}>
                                    <strong>{site.name}</strong>
                                    <div style={{ color: MUTED, fontSize: 13, marginTop: 2 }}>{site.caption}</div>
                                </figcaption>
                            </figure>
                        )
                    })}
                    {Array.from({ length: empty }, (_, i) => {
                        const n = sites.length + i + 1
                        return (
                            <MediaPlaceholder key={n} compact media="screenshot" frame="laptop"
                                description="Full-page screenshot of a site you built, with its name and a one-line style caption"
                                slotKey={`website-builder:site-${n}`} />
                        )
                    })}
                </div>
            </div>
        </section>
    )
}
