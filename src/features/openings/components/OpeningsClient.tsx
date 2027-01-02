'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { DateTime } from 'luxon'
import { toast } from 'sonner'
import { ChevronLeft, ChevronRight, Copy, Download, ImageIcon, Loader2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useUpgrade } from '@/features/billing/components/UpgradeDialog'
import { buildOpenings, openingsCaption, SERVICE_MARKS, type ServiceStarts, type TimesMode } from '../openings'
import { getOpenings } from '../server/actions'
import { drawGraphic, FORMATS, LOOKS, loadFont, loadImage, textOn, type GraphicContent, type GraphicFormat, type GraphicLook, type GraphicStyle } from '../graphic'

export interface OpeningsBrand {
    background: string
    card: string
    text: string
    accent: string
    headingFont: string
    bodyFont: string
    scriptFont: string | null
    logo: string | null
}

type ColorWay = 'brand' | 'light' | 'dark' | 'accent' | 'custom'
const COLORWAYS: { id: ColorWay; label: string }[] = [
    { id: 'brand', label: 'Your site' },
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'accent', label: 'Bold' },
    { id: 'custom', label: 'Custom' },
]

const MODES: { id: TimesMode; label: string; example: string }[] = [
    { id: 'windows', label: 'Open windows', example: '10 AM – 2 PM' },
    { id: 'every', label: 'Every opening', example: '10 AM, 10:15, 10:30… (long)' },
    { id: 'few', label: 'A few times', example: '10 AM, 12 PM, 2 PM' },
]
/** Instagram's caption limit. */
const CAPTION_LIMIT = 2200

const SANS = 'Inter, system-ui, sans-serif'

/**
 * Share openings: a post-ready graphic of real open times in the business's
 * look. Five looks, three Instagram sizes, their colors, fonts, logo and
 * photos. Month, Spotlight and photo backgrounds come with Growth.
 */
export default function OpeningsClient({ services, businessName, bookingLink, brand, photos, plan }: {
    /** deal: badge text when a deal covers the service ("20% off"), for the graphic and caption. */
    services: { id: string; name: string; deal?: string | null }[]
    businessName: string
    bookingLink: string
    brand: OpeningsBrand
    photos: string[]
    plan: 'STARTER' | 'GROWTH'
}) {
    const growth = plan === 'GROWTH'
    const { openUpgrade } = useUpgrade()
    const [allServices, setAllServices] = useState(true)
    const [picked, setPicked] = useState<string[]>(services[0] ? [services[0].id] : [])
    const serviceIds = useMemo(() => (allServices ? services.map(s => s.id) : picked), [allServices, picked, services])
    const [mode, setMode] = useState<TimesMode>('windows')
    // Long lists take several images.
    const [page, setPage] = useState(0)
    const [pages, setPages] = useState(1)
    const [look, setLook] = useState<GraphicLook>('list')
    const [format, setFormat] = useState<GraphicFormat>('story')
    const [colorway, setColorway] = useState<ColorWay>('brand')
    const [custom, setCustom] = useState({ bg: brand.background, accent: brand.accent })
    const [photo, setPhoto] = useState<string | null>(null)
    const [dim, setDim] = useState(0.5)
    const [showLogo, setShowLogo] = useState(!!brand.logo)
    // Near the end of a month, next month is the useful one.
    const [month, setMonth] = useState(() => (DateTime.now().endOf('month').diff(DateTime.now(), 'days').days < 7 ? DateTime.now().plus({ months: 1 }) : DateTime.now()).toFormat('yyyy-LL'))
    const [announce, setAnnounce] = useState(() => ({
        title: `${DateTime.now().plus({ months: 1 }).toFormat('LLLL')} bookings open`,
        when: DateTime.now().plus({ days: 7 }).toFormat('cccc, LLL d') + ' · 9 AM',
    }))
    const [starts, setStarts] = useState<ServiceStarts[] | null>(null)
    const [loading, setLoading] = useState(false)
    const [assets, setAssets] = useState<{ photo: HTMLImageElement | null; logo: HTMLImageElement | null; fonts: boolean }>({ photo: null, logo: null, fonts: false })
    const canvasRef = useRef<HTMLCanvasElement>(null)
    // In the order picked, so the marks match the buttons.
    const chosen = useMemo(() => (starts ? serviceIds.flatMap(id => starts.find(s => s.id === id) ?? []) : null), [starts, serviceIds])
    const merged = useMemo(() => (chosen ? buildOpenings(chosen, mode, allServices) : null), [chosen, mode, allServices])
    const days = merged?.days ?? null
    // One service: its name. Several: the legend (¹ Silk Press  ² Knotless), or a note that times vary.
    const serviceName = merged ? `${merged.legend}${merged.varies ? ' · times vary by service' : ''}` : ''
    // Deals on the services shown (src/features/deals): "20% off Silk Press".
    const dealText = useMemo(() => serviceIds
        .map(id => services.find(s => s.id === id))
        .filter((s): s is { id: string; name: string; deal: string } => !!s?.deal)
        .map(s => `${s.deal} ${s.name}`)
        .join(' · '), [serviceIds, services])

    // How far ahead to look: the Month look needs to reach the end of the month shown.
    const span = useMemo(() => {
        if (look !== 'month') return look === 'week' ? 7 : 14
        const end = DateTime.fromISO(`${month}-01`).endOf('month')
        return Math.max(1, Math.min(62, Math.ceil(end.diff(DateTime.now().startOf('day'), 'days').days)))
    }, [look, month])

    useEffect(() => {
        if (!services.length) return
        let active = true
        setLoading(true)
        // Every service at once; picking services and styles then needs no more loading.
        getOpenings(null, span).then(r => {
            if (!active) return
            if (!r.ok) toast.error(r.error)
            else setStarts(r.services)
        }).catch(() => { if (active) toast.error('Could not work out your openings.') })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [span, services])

    // Their fonts and logo, then the chosen photo, loaded before drawing.
    useEffect(() => {
        let active = true
        Promise.all([loadFont(brand.headingFont), loadFont(brand.bodyFont), brand.scriptFont ? loadFont(brand.scriptFont, [400]) : null, loadImage(brand.logo)])
            .then(([, , , logo]) => { if (active) setAssets(a => ({ ...a, logo, fonts: true })) })
        return () => { active = false }
    }, [brand.headingFont, brand.bodyFont, brand.scriptFont, brand.logo])
    useEffect(() => {
        let active = true
        loadImage(photo).then(img => { if (active) setAssets(a => ({ ...a, photo: img })) })
        return () => { active = false }
    }, [photo])

    const style = useMemo<GraphicStyle>(() => {
        const ways: Record<ColorWay, { bg: string; text: string; accent: string }> = {
            brand: { bg: brand.background, text: brand.text, accent: brand.accent },
            light: { bg: '#FAF7F2', text: '#1A1818', accent: brand.accent },
            dark: { bg: '#121011', text: '#F6EFE6', accent: brand.accent },
            accent: { bg: brand.accent, text: textOn(brand.accent), accent: textOn(brand.accent) },
            custom: { bg: custom.bg, text: textOn(custom.bg), accent: custom.accent },
        }
        const c = ways[colorway]
        return {
            background: c.bg, text: c.text, accent: c.accent, accentText: textOn(c.accent),
            headingFont: brand.headingFont, bodyFont: brand.bodyFont, scriptFont: brand.scriptFont,
            photo: growth ? assets.photo : null, photoDim: dim,
            logo: showLogo ? assets.logo : null,
        }
    }, [brand, colorway, custom, assets, dim, showLogo, growth])

    const content = useMemo<GraphicContent>(() => ({
        businessName, serviceName, days: days ?? [], month, link: bookingLink, announceTitle: announce.title, announceWhen: announce.when, deal: dealText,
    }), [businessName, serviceName, days, month, bookingLink, announce, dealText])

    useEffect(() => {
        if (!canvasRef.current || !days || !assets.fonts) return
        const n = drawGraphic(canvasRef.current, look, format, content, style, page)
        setPages(n)
        if (page >= n) setPage(0)
    }, [days, look, format, style, content, assets.fonts, page])

    const caption = useMemo(() => look === 'announce'
        ? `${announce.title} ✨\n\n${announce.when}\n\nSet a reminder and book at ${bookingLink}`
        : mode !== 'windows' && (chosen ?? []).length > 1 && (chosen ?? []).length <= SERVICE_MARKS.length && days?.length
            // Two or three services: each one's times, without the marks.
            ? (chosen ?? []).map(sv => `${sv.name}\n` + buildOpenings([sv], mode).days.filter(d => look !== 'month' || d.date.startsWith(month)).map(d => `${DateTime.fromISO(d.date).toFormat('ccc L/d')}: ${d.times.join(', ')}`).join('\n')).join('\n\n') + `\n\nBook now: ${bookingLink}`
            : openingsCaption(businessName, (days ?? []).filter(d => look !== 'month' || d.date.startsWith(month)).map(d => ({ label: DateTime.fromISO(d.date).toFormat('ccc L/d'), times: d.times })), bookingLink),
    [days, chosen, mode, businessName, bookingLink, look, month, announce])
    const fullCaption = dealText && look !== 'announce' ? `${caption}\n\n✨ ${dealText}` : caption

    const pickLook = (l: GraphicLook) => {
        if (LOOKS[l].growth && !growth) { openUpgrade(); return }
        setLook(l)
    }

    const download = async (only?: number) => {
        // Drawn off screen, so the preview stays on the image being looked at.
        const canvas = document.createElement('canvas')
        for (let i = only ?? 0; i <= (only ?? pages - 1); i++) {
            let blob: Blob | null = null
            try {
                drawGraphic(canvas, look, format, content, style, i)
                blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'))
            } catch { /* a photo the browser won't let us export */ }
            if (!blob) { toast.error('Couldn’t make the image. Try without the photo.'); return }
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${businessName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${look}-${format}${pages > 1 ? `-${i + 1}` : ''}.png`
            a.click()
            // Browsers drop downloads started in the same instant.
            await new Promise(r => setTimeout(r, 300))
            URL.revokeObjectURL(url)
        }
    }

    const copyCaption = async () => {
        try { await navigator.clipboard.writeText(fullCaption); toast.success('Caption copied') } catch { toast.error('Couldn’t copy. Select the text instead.') }
    }

    if (!services.length) {
        return <div className="p-6 text-sm text-muted-foreground">Add a service first to share your openings.</div>
    }

    const marked = mode !== 'windows' && serviceIds.length > 1 && serviceIds.length <= SERVICE_MARKS.length
    const months = [0, 1].map(i => DateTime.now().plus({ months: i }))
    return (
        <div className="px-4 pb-16 sm:px-6" style={{ fontFamily: SANS }}>
            <div className="mt-5">
                <h2 className="text-lg font-semibold">Share Openings</h2>
                <p className="max-w-xl text-sm text-muted-foreground">
                    A post-ready graphic of your real open times, in your colors and fonts. Download it for Instagram and paste the caption.
                </p>
            </div>
            <Separator className="my-3" />

            <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[360px_minmax(0,1fr)]">
                <div className="flex flex-col gap-5">
                    <section className="flex flex-col gap-2">
                        <p className="text-sm font-medium">Look</p>
                        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Look">
                            {(Object.keys(LOOKS) as GraphicLook[]).map(l => {
                                const locked = LOOKS[l].growth && !growth
                                return (
                                    <button key={l} type="button" role="radio" aria-checked={look === l} onClick={() => pickLook(l)}
                                        className="flex flex-col items-start gap-0.5 rounded-xl border p-3 text-left transition-shadow hover:shadow-sm"
                                        style={{ borderColor: look === l ? '#1A1818' : '#E8E2D6', borderWidth: look === l ? 2 : 1 }}>
                                        <span className="flex items-center gap-1.5 text-sm font-semibold">{LOOKS[l].name}{locked && <Lock size={11} aria-label="Growth" />}</span>
                                        <span className="text-xs text-muted-foreground">{LOOKS[l].description}</span>
                                    </button>
                                )
                            })}
                        </div>
                    </section>

                    {look !== 'announce' ? (
                        <fieldset className="flex flex-col gap-1.5 text-sm font-medium">
                            <legend className="mb-1.5">Services</legend>
                            <div className="flex flex-wrap gap-2" data-testid="openings-services">
                                {services.length > 1 && (
                                    <button type="button" aria-pressed={allServices} onClick={() => setAllServices(true)}
                                        className="rounded-full border px-3 py-1.5 text-xs font-medium"
                                        style={allServices ? { background: '#1A1818', color: '#fff', borderColor: '#1A1818' } : { borderColor: '#E8E2D6' }}>
                                        All services
                                    </button>
                                )}
                                {services.map(s => {
                                    const i = allServices && services.length > 1 ? -1 : serviceIds.indexOf(s.id)
                                    const on = i >= 0
                                    return (
                                        <button key={s.id} type="button" aria-pressed={on}
                                            onClick={() => {
                                                if (allServices) { setAllServices(false); setPicked([s.id]); return }
                                                setPicked(ids => (on ? (ids.length > 1 ? ids.filter(x => x !== s.id) : ids) : [...ids, s.id]))
                                            }}
                                            className="rounded-full border px-3 py-1.5 text-xs font-medium"
                                            style={on ? { background: '#1A1818', color: '#fff', borderColor: '#1A1818' } : { borderColor: '#E8E2D6' }}>
                                            {on && marked ? `${SERVICE_MARKS[i]} ` : ''}{s.name}
                                        </button>
                                    )
                                })}
                            </div>
                            {marked && (
                                <p className="text-xs font-normal text-muted-foreground">Times open for every service show plainly; the others are marked with the service’s number.</p>
                            )}
                        </fieldset>
                    ) : (
                        <div className="grid gap-3">
                            <label className="flex flex-col gap-1.5 text-sm font-medium">Headline
                                <input value={announce.title} maxLength={40} onChange={e => setAnnounce(a => ({ ...a, title: e.target.value }))} className="h-10 rounded-md border px-3 text-sm" />
                            </label>
                            <label className="flex flex-col gap-1.5 text-sm font-medium">When
                                <input value={announce.when} maxLength={50} onChange={e => setAnnounce(a => ({ ...a, when: e.target.value }))} className="h-10 rounded-md border px-3 text-sm" />
                            </label>
                        </div>
                    )}
                    {look !== 'announce' && look !== 'month' && (
                        <section className="flex flex-col gap-2">
                            <p className="text-sm font-medium">How to show your times</p>
                            <div className="grid gap-2" role="radiogroup" aria-label="How to show your times">
                                {MODES.map(m => (
                                    <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => { setMode(m.id); setPage(0) }}
                                        className="flex items-baseline justify-between gap-3 rounded-xl border p-3 text-left"
                                        style={{ borderColor: mode === m.id ? '#1A1818' : '#E8E2D6', borderWidth: mode === m.id ? 2 : 1 }}>
                                        <span className="text-sm font-semibold">{m.label}</span>
                                        <span className="text-right text-xs text-muted-foreground">{m.example}</span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}
                    {look === 'month' && (
                        <label className="flex flex-col gap-1.5 text-sm font-medium">
                            Month
                            <Select value={month} onValueChange={setMonth}>
                                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>{months.map(m => <SelectItem key={m.toFormat('yyyy-LL')} value={m.toFormat('yyyy-LL')}>{m.toFormat('LLLL yyyy')}</SelectItem>)}</SelectContent>
                            </Select>
                        </label>
                    )}

                    <section className="flex flex-col gap-2">
                        <p className="text-sm font-medium">Size</p>
                        <div className="grid grid-cols-3 gap-2">
                            {(Object.keys(FORMATS) as GraphicFormat[]).map(f => (
                                <button key={f} type="button" onClick={() => setFormat(f)} aria-pressed={format === f}
                                    className="flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-medium"
                                    style={{ borderColor: format === f ? '#1A1818' : '#E8E2D6', borderWidth: format === f ? 2 : 1 }}>
                                    <span aria-hidden className="rounded-[3px] border-2" style={{ borderColor: 'currentColor', width: 22, height: 22 * FORMATS[f].h / FORMATS[f].w }} />
                                    {FORMATS[f].label}
                                </button>
                            ))}
                        </div>
                    </section>

                    <section className="flex flex-col gap-2">
                        <p className="text-sm font-medium">Colors</p>
                        <div className="flex flex-wrap gap-2">
                            {COLORWAYS.map(cw => (
                                <button key={cw.id} type="button" onClick={() => setColorway(cw.id)} aria-pressed={colorway === cw.id}
                                    className="rounded-full border px-3 py-1.5 text-xs font-medium"
                                    style={colorway === cw.id ? { background: '#1A1818', color: '#fff', borderColor: '#1A1818' } : { borderColor: '#E8E2D6' }}>
                                    {cw.label}
                                </button>
                            ))}
                        </div>
                        {colorway === 'custom' && (
                            <div className="flex gap-4 text-xs">
                                <label className="flex items-center gap-2">Background <input type="color" value={custom.bg} onChange={e => setCustom(c => ({ ...c, bg: e.target.value }))} className="h-8 w-12 rounded border" /></label>
                                <label className="flex items-center gap-2">Accent <input type="color" value={custom.accent} onChange={e => setCustom(c => ({ ...c, accent: e.target.value }))} className="h-8 w-12 rounded border" /></label>
                            </div>
                        )}
                        {brand.logo && (
                            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showLogo} onChange={e => setShowLogo(e.target.checked)} /> Show my logo</label>
                        )}
                    </section>

                    <section className="flex flex-col gap-2">
                        <p className="flex items-center gap-1.5 text-sm font-medium">Photo background {!growth && <Lock size={11} aria-label="Growth" />}</p>
                        {photos.length ? (
                            <div className="grid grid-cols-5 gap-1.5">
                                <button type="button" onClick={() => setPhoto(null)} aria-pressed={!photo} className="flex aspect-square items-center justify-center rounded-lg border text-[11px]" style={{ borderColor: !photo ? '#1A1818' : '#E8E2D6', borderWidth: !photo ? 2 : 1 }}>None</button>
                                {photos.slice(0, 9).map(u => (
                                    <button key={u} type="button" onClick={() => (growth ? setPhoto(u) : openUpgrade())} aria-pressed={photo === u} aria-label="Use this photo"
                                        className="aspect-square overflow-hidden rounded-lg border" style={{ borderColor: photo === u ? '#1A1818' : '#E8E2D6', borderWidth: photo === u ? 2 : 1 }}>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={u} alt="" className="h-full w-full object-cover" />
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="flex items-center gap-2 text-xs text-muted-foreground"><ImageIcon size={14} /> Add photos to your website to use them here.</p>
                        )}
                        {photo && growth && (
                            <label className="flex items-center gap-3 text-xs">Darken
                                <input type="range" min={0.2} max={0.8} step={0.05} value={dim} onChange={e => setDim(Number(e.target.value))} className="flex-1" />
                            </label>
                        )}
                    </section>

                    <div className="flex flex-wrap gap-2">
                        <Button onClick={() => download()} disabled={!days || loading}><Download className="size-4" /> {pages > 1 ? `Download all ${pages}` : 'Download'}</Button>
                        {pages > 1 && <Button variant="outline" onClick={() => download(page)} disabled={!days || loading}>Just this one</Button>}
                        <Button variant="outline" onClick={copyCaption} disabled={!days}><Copy className="size-4" /> Copy caption</Button>
                    </div>
                    <textarea readOnly value={fullCaption} aria-label="Caption" className="h-36 resize-none rounded-md border p-2 text-xs" />
                    {fullCaption.length > CAPTION_LIMIT && <p className="text-xs" style={{ color: '#B45309' }}>This caption is longer than Instagram allows ({CAPTION_LIMIT.toLocaleString()} characters). Open windows is shorter.</p>}
                </div>

                <div className="flex flex-col items-center gap-4">
                    {pages > 1 && (
                        <div className="flex items-center gap-3 text-sm" data-testid="openings-pages">
                            <Button variant="outline" size="icon" aria-label="Previous image" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="size-4" /></Button>
                            Image {page + 1} of {pages}
                            <Button variant="outline" size="icon" aria-label="Next image" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}><ChevronRight className="size-4" /></Button>
                        </div>
                    )}
                    {(loading && !days) || !assets.fonts ? (
                        <Loader2 className="mt-20 size-6 animate-spin" />
                    ) : (
                        <canvas ref={canvasRef} data-testid="openings-canvas" className="h-auto w-full rounded-2xl shadow-[0_24px_60px_-28px_rgba(0,0,0,.45)]"
                            style={{ maxWidth: format === 'story' ? 360 : format === 'post' ? 440 : 480 }} />
                    )}
                </div>
            </div>
        </div>
    )
}
