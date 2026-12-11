'use client'

// Site-wide touches from Site look that belong to the live page, not to one
// section: smooth scrolling, the opening screen and the "View" cursor. Growth
// only, never in the editor or thumbnails, and off with reduce motion.

import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useBuilder } from './context'
import { LogoMark } from './primitives'

/** Gliding, weighted scrolling with a mouse or trackpad. Touch scrolling stays native. */
export function SmoothScroll() {
    useEffect(() => {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
        const lenis = new Lenis({
            lerp: 0.09,
            autoRaf: true,
            anchors: { offset: -72 },
            // Dialogs (the photo viewer, the phone menu) scroll on their own.
            prevent: node => !!node.closest?.('[role="dialog"], [aria-modal="true"]'),
        })
        return () => lenis.destroy()
    }, [])
    return null
}

// Runs before the page is interactive: once per visit, and only with motion allowed.
// Marks the screen as seen (CSS hides it) or records when it ends, so entrances wait for it.
const INTRO_SCRIPT = `(function(){var el=document.currentScript&&document.currentScript.previousElementSibling;if(!el)return;window.__aaIntroRan=1;try{if(sessionStorage.getItem('aa-intro')){el.setAttribute('data-seen','');return}sessionStorage.setItem('aa-intro','1')}catch(e){}if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;window.__aaIntroEnd=performance.now()+1750})()`

/** A short opening screen with the name or logo; it lifts away to show the page. */
export function IntroScreen({ kind, style }: { kind: 'name' | 'logo'; style: React.CSSProperties }) {
    const { info, themeProps } = useBuilder()
    const logo = kind === 'logo' && themeProps.logo
    return (
        <>
            <div className="aa-intro" aria-hidden style={style} suppressHydrationWarning>
                {logo
                    ? <span className="flex"><LogoMark base={Math.round(72 * 36 / (themeProps.logoSize ?? 36))} /></span>
                    : <span className="px-6 text-center uppercase" style={{ fontFamily: 'var(--s-heading)', fontSize: 'clamp(26px, 5vw, 54px)', lineHeight: 1.1 }}>{info.businessName}</span>}
            </div>
            <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        </>
    )
}

const VIEWABLE = '[data-section="Gallery"] [data-enter="media"], [data-section="Lookbook"] [data-enter="media"]'

/** A "View" circle that follows the pointer over gallery and lookbook photos (computers only). */
export function ViewCursor({ style }: { style: React.CSSProperties }) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const el = ref.current
        if (!el || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
        let frame = 0, x = 0, y = 0
        const draw = () => { frame = 0; el.style.transform = `translate3d(${x}px, ${y}px, 0)` }
        const move = (e: PointerEvent) => {
            x = e.clientX; y = e.clientY
            if (!frame) frame = requestAnimationFrame(draw)
            const over = !!(e.target as Element | null)?.closest?.(VIEWABLE)
            if (over !== el.hasAttribute('data-on')) el.toggleAttribute('data-on', over)
        }
        const leave = () => el.removeAttribute('data-on')
        document.addEventListener('pointermove', move, { passive: true })
        document.documentElement.addEventListener('pointerleave', leave)
        return () => {
            document.removeEventListener('pointermove', move)
            document.documentElement.removeEventListener('pointerleave', leave)
            if (frame) cancelAnimationFrame(frame)
        }
    }, [])
    return <div ref={ref} className="aa-cursor" aria-hidden style={style}>View</div>
}
