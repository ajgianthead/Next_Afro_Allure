// Stands in for a screenshot or screen recording that hasn't been added yet.
// Shows what to capture and the slot key to file it under in SLOT_MEDIA
// (../media.ts); once that entry exists, the real media replaces this.

const INK = '#1A1818'
const MUTED = '#6F6863'
const SANS = "'Inter', system-ui, sans-serif"
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace"

export type PlaceholderFrame = 'laptop' | 'phone' | 'plain'

export function MediaPlaceholder({ media, frame, description, slotKey, compact = false }: {
    media: 'screenshot' | 'recording'
    frame: PlaceholderFrame
    description: string
    /** e.g. 'payments:row-2' */
    slotKey: string
    compact?: boolean
}) {
    const phone = frame === 'phone'
    const label = media === 'recording' ? 'Screen recording' : 'Screenshot'
    return (
        <figure style={{ margin: 0 }}>
            <div role="img" aria-label={`${label} coming soon: ${description}`} style={{
                width: phone ? 270 : '100%', maxWidth: '100%', margin: '0 auto',
                aspectRatio: phone ? '9 / 18' : frame === 'laptop' ? '16 / 10' : '4 / 3',
                borderRadius: phone ? 36 : 20,
                border: '2px dashed color-mix(in srgb, var(--acc, #C9974A) 55%, #E8E2D6)',
                background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.8) 0 14px, rgba(240,235,227,.8) 14px 28px)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
                gap: compact ? 8 : 12, padding: compact ? 16 : 28, boxSizing: 'border-box',
            }}>
                <span aria-hidden style={{ fontSize: compact ? 22 : 30, lineHeight: 1 }}>{media === 'recording' ? '🎥' : '📷'}</span>
                <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase', color: MUTED, fontWeight: 700 }}>
                    {label} · {frame === 'plain' ? 'any size' : frame}
                </span>
                <span style={{ fontFamily: SANS, fontSize: compact ? 12 : 14, color: INK, lineHeight: 1.5, maxWidth: 380 }}>{description}</span>
                <code style={{ fontFamily: MONO, fontSize: 11, color: MUTED, background: 'rgba(255,255,255,.9)', border: '1px solid #E8E2D6', borderRadius: 6, padding: '3px 8px' }}>
                    {slotKey}
                </code>
            </div>
        </figure>
    )
}
