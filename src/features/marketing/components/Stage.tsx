'use client'

// Product graphics on the marketing pages: a crop of the real dashboard with a
// soft shadow, sitting straight on the page. When a graphic runs off an edge
// (`bleed`), that edge fades into the page and the graphic slides in from that
// side as it scrolls into view; whole graphics slide up from below. Small UI
// cards (`callouts`) sit around it and bob gently. Screenshot sequences
// ('steps') crossfade like a short screen recording, with a tap ripple before
// each change.

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import type { Callout, SlotMedia, Step } from '../media'

const DEFAULT_MS = 2600
/** Room around a graphic for its shadow, kept inside the clipping box. */
const ROOM = 60

function useReveal() {
    const ref = useRef<HTMLDivElement>(null)
    const [shown, setShown] = useState(false)
    const [visible, setVisible] = useState(false)
    useEffect(() => {
        const el = ref.current
        if (!el) return
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(true); return }
        const io = new IntersectionObserver(([e]) => {
            setVisible(e.isIntersecting)
            if (e.isIntersecting) setShown(true)
        }, { threshold: 0.2 })
        io.observe(el)
        return () => io.disconnect()
    }, [])
    return { ref, shown, visible }
}

/** Screenshots in order, crossfading while on screen. */
function Steps({ steps, alt, sizes, playing, priority }: { steps: Step[]; alt: string; sizes: string; playing: boolean; priority?: boolean }) {
    const [i, setI] = useState(0)
    const [tapping, setTapping] = useState(false)
    useEffect(() => {
        if (!playing || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
        const ms = steps[i].ms ?? DEFAULT_MS
        const t1 = steps[i].tap ? setTimeout(() => setTapping(true), Math.max(0, ms - 900)) : undefined
        const t2 = setTimeout(() => { setTapping(false); setI(n => (n + 1) % steps.length) }, ms)
        return () => { clearTimeout(t1); clearTimeout(t2) }
    }, [playing, i, steps])
    const tap = steps[i].tap
    return (
        <div style={{ position: 'relative' }}>
            {steps.map((s, n) => (
                <Image key={s.src} src={s.src} alt={n === 0 ? alt : ''} aria-hidden={n !== 0} width={0} height={0} sizes={sizes} preload={priority && n === 0}
                    style={{
                        width: '100%', height: 'auto', display: 'block',
                        ...(n === 0 ? {} : { position: 'absolute', inset: 0 }),
                        opacity: n === i ? 1 : 0, transition: 'opacity .55s ease',
                    }} />
            ))}
            {tap && tapping && <span aria-hidden className="aa-g-tap" style={{ left: `${tap[0]}%`, top: `${tap[1]}%` }} />}
        </div>
    )
}

/** `priority`: the page's hero (its largest paint), so the first image loads eagerly. */
function Media({ m, sizes, playing, priority }: { m: SlotMedia; sizes: string; playing: boolean; priority?: boolean }) {
    if (m.kind === 'steps') return <Steps steps={m.steps} alt={m.alt} sizes={sizes} playing={playing} priority={priority} />
    if (m.kind === 'image') return <Image src={m.src} alt={m.alt} width={0} height={0} sizes={sizes} preload={priority} style={{ width: '100%', height: 'auto', display: 'block' }} />
    if (m.kind === 'video') return <video src={m.src} poster={m.poster} aria-label={m.alt} autoPlay muted loop playsInline preload="metadata" style={{ width: '100%', display: 'block' }} />
    return null
}

/** Cards around a graphic: they pop in after it, then bob. Positions are percent of the graphic's box. */
function Callouts({ callouts, shown }: { callouts?: Callout[]; shown: boolean }) {
    return <>{callouts?.map((c, n) => (
        <div key={c.src} className={`aa-g-callout ${shown ? 'is-in' : ''}`}
            style={{ '--x': `${c.x}%`, '--y': `${c.y}%`, width: `${c.w}%`, transitionDelay: `${0.45 + n * 0.18}s` } as React.CSSProperties}>
            <div className="aa-g-bob" style={{ animationDelay: `${n * -1.3}s`, animationDuration: `${3.2 + n * 0.6}s` }}>
                <Image src={c.src} alt={c.alt} width={0} height={0} sizes="40vw" style={{ width: '100%', height: 'auto', display: 'block' }} />
            </div>
        </div>
    ))}</>
}

export function Stage({ m, priority }: { m: SlotMedia; priority?: boolean }) {
    const bleed = m.bleed ?? 'none'
    const { ref, shown, visible } = useReveal()
    const sizes = '(max-width: 1024px) 100vw, 60vw'
    const shot = <div className="aa-g-shot"><Media m={m} sizes={sizes} playing={visible} priority={priority} /></div>

    // The window is what shows of a graphic that runs off an edge; the box around
    // it clips there (leaving room for the shadow elsewhere) and fades that edge.
    let body: React.ReactNode
    if (bleed === 'bottom') {
        body = (
            <div className="aa-g-clip" style={{ margin: `-${ROOM}px -${ROOM}px 0`, padding: `${ROOM}px ${ROOM}px 0`, WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 130px), transparent)', maskImage: 'linear-gradient(to bottom, #000 calc(100% - 130px), transparent)' }}>
                <div style={{ position: 'relative', aspectRatio: '5 / 4' }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%' }}>{shot}</div>
                </div>
            </div>
        )
    } else if (bleed === 'right') {
        body = (
            // Runs on toward the screen edge; the hero section clips it there.
            <div className="aa-g-clip" style={{ margin: `-${ROOM}px -32% -${ROOM}px -${ROOM}px`, padding: `${ROOM}px 0 ${ROOM}px ${ROOM}px`, WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 140px), transparent)', maskImage: 'linear-gradient(to right, #000 calc(100% - 140px), transparent)' }}>
                <div style={{ position: 'relative', aspectRatio: '1.5 / 1' }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%' }}>{shot}</div>
                </div>
            </div>
        )
    } else if (bleed === 'left') {
        body = (
            // The mirror of 'right', for a graphic on the left of its row: it runs off the left edge.
            <div className="aa-g-clip" style={{ margin: `-${ROOM}px -${ROOM}px -${ROOM}px -32%`, padding: `${ROOM}px ${ROOM}px ${ROOM}px 0`, WebkitMaskImage: 'linear-gradient(to left, #000 calc(100% - 140px), transparent)', maskImage: 'linear-gradient(to left, #000 calc(100% - 140px), transparent)' }}>
                <div style={{ position: 'relative', aspectRatio: '1.5 / 1' }}>
                    <div style={{ position: 'absolute', top: 0, right: 0, width: '100%' }}>{shot}</div>
                </div>
            </div>
        )
    } else {
        body = shot
    }

    return (
        // flow-root: the clip box's negative margins must not collapse through the figure.
        <figure ref={ref} className={`aa-g aa-g-from-${bleed === 'right' || bleed === 'left' ? bleed : 'bottom'} ${shown ? 'is-in' : ''}`} style={{ margin: 0, position: 'relative', display: 'flow-root' }}>
            {body}
            <Callouts callouts={m.callouts} shown={shown} />
            <GraphicStyles />
        </figure>
    )
}

/** A phone screenshot in a slim phone, sliding up from below, with cards around it. */
export function StagePhone({ m, priority }: { m: SlotMedia; priority?: boolean }) {
    const { ref, shown, visible } = useReveal()
    return (
        <figure ref={ref} className={`aa-g aa-g-from-bottom ${shown ? 'is-in' : ''}`} style={{ margin: 0, position: 'relative', width: '100%', maxWidth: 520, marginInline: 'auto' }}>
            <div style={{
                width: '58%', margin: '0 auto', borderRadius: 44, padding: 8, background: '#0F0E0E',
                boxShadow: '0 50px 90px -24px rgba(15,14,14,.45), inset 0 0 0 1.5px #2A2727',
            }}>
                <div style={{ position: 'relative', borderRadius: 36, overflow: 'hidden', background: '#fff' }}>
                    <Media m={m} sizes="(max-width: 720px) 70vw, 300px" playing={visible} priority={priority} />
                    <span aria-hidden style={{ position: 'absolute', top: 9, left: '50%', transform: 'translateX(-50%)', width: '30%', height: 20, borderRadius: 11, background: '#0F0E0E' }} />
                </div>
            </div>
            <Callouts callouts={m.callouts} shown={shown} />
            <GraphicStyles />
        </figure>
    )
}

function GraphicStyles() {
    return <style>{`
        .aa-g-shot {
            position: relative; border-radius: 16px; overflow: hidden; background: #fff;
            box-shadow: 0 40px 80px -28px rgba(15,14,14,.32), 0 14px 30px -12px rgba(15,14,14,.14), 0 0 0 1px rgba(15,14,14,.06);
        }
        .aa-g-clip { overflow: hidden; }
        .aa-g > .aa-g-clip, .aa-g > .aa-g-shot, .aa-g > div:first-child {
            opacity: 0; transition: opacity .9s ease, transform 1.1s cubic-bezier(.22,1,.36,1);
        }
        .aa-g-from-right > .aa-g-clip, .aa-g-from-right > .aa-g-shot { transform: translateX(90px); }
        .aa-g-from-left > .aa-g-clip, .aa-g-from-left > .aa-g-shot { transform: translateX(-90px); }
        .aa-g-from-bottom > .aa-g-clip, .aa-g-from-bottom > .aa-g-shot, .aa-g-from-bottom > div:first-child { transform: translateY(70px); }
        .aa-g.is-in > .aa-g-clip, .aa-g.is-in > .aa-g-shot, .aa-g.is-in > div:first-child { opacity: 1; transform: none; }

        .aa-g-callout {
            position: absolute; z-index: 2; left: var(--x); top: var(--y); opacity: 0; transform: translateY(18px) scale(.94);
            transition: opacity .6s ease, transform .8s cubic-bezier(.34,1.56,.64,1);
        }
        /* Phones: cards stay on screen and off the words above. */
        @media (max-width: 720px) {
            .aa-g-callout { left: clamp(0px, var(--x), 100%); top: clamp(-2%, var(--y), 100%); }
        }
        .aa-g-callout.is-in { opacity: 1; transform: none; }
        .aa-g-bob {
            border-radius: 14px; overflow: hidden; background: #fff;
            box-shadow: 0 28px 50px -14px rgba(15,14,14,.34), 0 0 0 1px rgba(15,14,14,.06);
            animation: aa-g-bob 3.4s cubic-bezier(.45,.05,.35,1.45) infinite alternate;
        }
        @keyframes aa-g-bob { from { transform: translateY(0); } to { transform: translateY(-12px); } }

        .aa-g-tap {
            position: absolute; width: 44px; height: 44px; border-radius: 50%; pointer-events: none;
            background: color-mix(in srgb, var(--acc, #C9974A) 45%, transparent);
            border: 2px solid color-mix(in srgb, var(--acc, #C9974A) 80%, #fff);
            animation: aa-g-tap .8s ease-out infinite;
        }
        @keyframes aa-g-tap { 0% { transform: translate(-50%, -50%) scale(.4); opacity: .9; } 100% { transform: translate(-50%, -50%) scale(1.9); opacity: 0; } }

        @media (prefers-reduced-motion: reduce) {
            .aa-g > .aa-g-clip, .aa-g > .aa-g-shot, .aa-g > div:first-child, .aa-g-callout { opacity: 1 !important; transform: none !important; transition: none; }
            .aa-g-bob, .aa-g-tap { animation: none; }
        }
    `}</style>
}
