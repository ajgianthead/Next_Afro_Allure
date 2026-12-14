'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Check, Clock, Loader2 } from 'lucide-react'
import { DEFAULT_BOOKING_THEME, type BookingTheme } from '../types/theme'
import { siteFontWeights } from '@/features/siteBuilder/themes'

/** Seconds a successful result stays up before the client is sent back to the stylist's site. */
const REDIRECT_SECONDS = 5

export type ResultTone = 'success' | 'pending' | 'error' | 'loading'

/**
 * The screen a client lands on after booking or paying, dressed in the
 * business's booking theme. On success it counts down and sends them back
 * to the stylist's website.
 */
export function BookingResult({ tone, title, body, themeData, businessName, homeHref, action }: {
    tone: ResultTone
    title?: string
    body?: string
    themeData?: BookingTheme | null
    businessName?: string
    /** The stylist's website. Without it there's no countdown or link back. */
    homeHref?: string | null
    action?: { label: string; onClick: () => void }
}) {
    const theme = { ...DEFAULT_BOOKING_THEME, ...themeData }
    const accent = (themeData as any)?.secondaryColor ?? theme.accentColor
    const redirecting = tone === 'success' && !!homeHref
    const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS)

    useEffect(() => {
        const font = theme.fontFamily
        if (!font) return
        const id = `gfont-${font.replace(/\s+/g, '-').toLowerCase()}`
        if (document.getElementById(id)) return
        const link = document.createElement('link')
        link.id = id
        link.rel = 'stylesheet'
        const weights = siteFontWeights(font) ?? [400, 500, 600, 700]
        link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font)}:wght@${weights.join(';')}&display=swap`
        document.head.appendChild(link)
    }, [theme.fontFamily])

    useEffect(() => {
        if (!redirecting) return
        const tick = setInterval(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000)
        const go = setTimeout(() => window.location.assign(homeHref!), REDIRECT_SECONDS * 1000)
        return () => { clearInterval(tick); clearTimeout(go) }
    }, [redirecting, homeHref])

    const iconColor = tone === 'success' ? theme.primaryColor : tone === 'pending' ? accent : '#DC2626'
    const Icon = tone === 'success' ? Check : tone === 'pending' ? Clock : AlertCircle

    return (
        <div
            className="w-full flex items-center justify-center px-5 py-10"
            style={{ backgroundColor: theme.backgroundColor, minHeight: '100dvh', fontFamily: `'${theme.bodyFontFamily}', sans-serif` }}
        >
            <div
                className="aa-result-card w-full max-w-md flex flex-col items-center text-center gap-4 px-6 py-10"
                style={{
                    backgroundColor: theme.cardColor,
                    border: `1px solid ${theme.borderColor}`,
                    borderRadius: theme.cardRadius,
                }}
            >
                {tone === 'loading' ? (
                    <Loader2 className="size-8 animate-spin" style={{ color: theme.mutedColor }} />
                ) : (
                    <>
                        <div
                            className="aa-result-icon flex items-center justify-center size-16 rounded-full"
                            style={{ backgroundColor: `color-mix(in srgb, ${iconColor} 14%, transparent)`, color: iconColor }}
                        >
                            <Icon size={30} strokeWidth={2.5} />
                        </div>
                        {businessName && (
                            <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: accent }}>
                                {businessName}
                            </p>
                        )}
                        <h1
                            className="text-2xl font-semibold leading-tight"
                            style={{ color: theme.textColor, fontFamily: `'${theme.fontFamily}', serif` }}
                        >
                            {title}
                        </h1>
                        {body && <p className="text-sm max-w-xs" style={{ color: theme.mutedColor }}>{body}</p>}

                        {action && (
                            <button
                                type="button"
                                onClick={action.onClick}
                                className="mt-2 min-h-11 px-6 text-sm font-semibold transition-opacity hover:opacity-90"
                                style={{ backgroundColor: theme.primaryColor, color: theme.primaryTextColor, borderRadius: theme.buttonRadius }}
                            >
                                {action.label}
                            </button>
                        )}

                        {redirecting ? (
                            <div className="w-full flex flex-col items-center gap-3 mt-2">
                                <div className="w-full h-1 overflow-hidden rounded-full" style={{ backgroundColor: theme.borderColor }}>
                                    <div
                                        className="aa-result-bar h-full rounded-full"
                                        style={{ backgroundColor: theme.primaryColor, animationDuration: `${REDIRECT_SECONDS}s` }}
                                    />
                                </div>
                                <p className="text-xs" style={{ color: theme.mutedColor }}>
                                    Taking you back to {businessName || 'the site'} in {secondsLeft}s.{' '}
                                    <a href={homeHref!} className="underline font-medium" style={{ color: theme.textColor }}>Go now</a>
                                </p>
                            </div>
                        ) : homeHref && tone !== 'error' ? (
                            <a href={homeHref} className="text-sm underline font-medium mt-1" style={{ color: theme.textColor }}>
                                Back to {businessName || 'the site'}
                            </a>
                        ) : null}
                    </>
                )}
            </div>
            <style>{`
                @keyframes aa-result-in { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
                @keyframes aa-result-pop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } }
                @keyframes aa-result-fill { from { width: 0; } to { width: 100%; } }
                .aa-result-card { animation: aa-result-in .5s cubic-bezier(.22,1,.36,1) both; }
                .aa-result-icon { animation: aa-result-pop .55s cubic-bezier(.22,1,.36,1) .15s both; }
                .aa-result-bar { width: 0; animation-name: aa-result-fill; animation-timing-function: linear; animation-fill-mode: forwards; }
                @media (prefers-reduced-motion: reduce) {
                    .aa-result-card, .aa-result-icon { animation: none; }
                }
            `}</style>
        </div>
    )
}
