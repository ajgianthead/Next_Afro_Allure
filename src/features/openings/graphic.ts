// Share openings: the graphic itself, drawn on a canvas in the business's
// look, in Instagram sizes. Browser-only (canvas), no React.

import { DateTime } from 'luxon'
import type { OpeningDay } from './openings'

export type GraphicFormat = 'story' | 'post' | 'square'
export type GraphicLook = 'list' | 'week' | 'month' | 'spotlight' | 'announce'

export const FORMATS: Record<GraphicFormat, { w: number; h: number; label: string }> = {
    story: { w: 1080, h: 1920, label: 'Story (9:16)' },
    post: { w: 1080, h: 1350, label: 'Post (4:5)' },
    square: { w: 1080, h: 1080, label: 'Square (1:1)' },
}

export const LOOKS: Record<GraphicLook, { name: string; description: string; growth: boolean }> = {
    list: { name: 'List', description: 'Each day with its open times.', growth: false },
    week: { name: 'Week', description: 'Seven columns, times under each day.', growth: false },
    month: { name: 'Month', description: 'A calendar with open days marked.', growth: true },
    spotlight: { name: 'Spotlight', description: 'The next opening, big.', growth: true },
    announce: { name: 'Bookings open', description: 'Announce when your next dates open.', growth: false },
}

export interface GraphicStyle {
    background: string
    text: string
    accent: string
    accentText: string
    headingFont: string
    bodyFont: string
    /** Script font for the accent word, or null to use the heading font in italics. */
    scriptFont: string | null
    /** A photo under a darkening layer (text turns white). */
    photo: HTMLImageElement | null
    photoDim: number
    logo: HTMLImageElement | null
}

export interface GraphicContent {
    businessName: string
    serviceName: string
    days: OpeningDay[]
    /** The month shown by the Month look (yyyy-mm). */
    month: string
    link: string
    /** Bookings open: headline and when ("March bookings open" / "Friday, Feb 15 · 9 AM"). */
    announceTitle: string
    announceWhen: string
    /** A deal on the service(s) shown ("20% off Silk Press"), or ''. */
    deal?: string
}

const font = (weight: number | string, size: number, family: string, fallback: string, italic = false) =>
    `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px "${family}", ${fallback}`
const SERIF = 'Georgia, serif'
const SANS = 'Arial, sans-serif'

function luminance(hex: string): number {
    const m = hex.replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
    if (!m) return 1
    const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const alpha = (hex: string, a: number) => {
    const m = hex.replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
    if (!m) return `rgba(0,0,0,${a})`
    return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.min(r, h / 2, w / 2)
    ctx.beginPath()
    ctx.moveTo(x + rr, y)
    ctx.arcTo(x + w, y, x + w, y + h, rr)
    ctx.arcTo(x + w, y + h, x, y + h, rr)
    ctx.arcTo(x, y + h, x, y, rr)
    ctx.arcTo(x, y, x + w, y, rr)
    ctx.closePath()
}

/** Draws `img` to cover the canvas (cropped, centered). */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
}

/** Text that shrinks to fit `maxW`. Returns the font size used. */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, make: (s: number) => string, align: CanvasTextAlign = 'left'): number {
    let s = size
    ctx.font = make(s)
    while (ctx.measureText(text).width > maxW && s > 12) { s -= 2; ctx.font = make(s) }
    ctx.textAlign = align
    ctx.fillText(text, x, y)
    ctx.textAlign = 'left'
    return s
}

interface Palette { bg: string; fg: string; soft: string; faint: string; accent: string; accentText: string; onPhoto: boolean }

function palette(style: GraphicStyle): Palette {
    const onPhoto = !!style.photo
    const fg = onPhoto ? '#FFFFFF' : style.text
    return {
        bg: style.background,
        fg,
        soft: onPhoto ? 'rgba(255,255,255,0.78)' : alpha(style.text, 0.66),
        faint: onPhoto ? 'rgba(255,255,255,0.16)' : alpha(style.text, 0.08),
        accent: style.accent,
        accentText: style.accentText,
        onPhoto,
    }
}

/** Header: the logo (or name), small. Returns the y below it. */
function header(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, top: number, pad: number, center = false): number {
    if (s.logo && !p.onPhoto) {
        const h = 96
        const lw = Math.min(360, (s.logo.naturalWidth / s.logo.naturalHeight) * h)
        ctx.drawImage(s.logo, center ? (w - lw) / 2 : pad, top, lw, h)
        return top + h + 36
    }
    ctx.fillStyle = p.soft
    fitText(ctx, c.businessName.toUpperCase(), center ? w / 2 : pad, top + 34, w - pad * 2, 30, z => font(700, z, s.bodyFont, SANS), center ? 'center' : 'left')
    return top + 80
}

/** "Openings" with a script (or italic) accent word, e.g. "Openings *this week*". */
function title(ctx: CanvasRenderingContext2D, word: string, accent: string, s: GraphicStyle, p: Palette, x: number, y: number, maxW: number, size: number, center = false): number {
    ctx.fillStyle = p.fg
    ctx.font = font(400, size, s.headingFont, SERIF)
    const ww = ctx.measureText(word + ' ').width
    const aFont = s.scriptFont ? font(400, size * 1.12, s.scriptFont, 'cursive') : font(400, size, s.headingFont, SERIF, true)
    ctx.font = aFont
    const aw = ctx.measureText(accent).width
    const total = ww + aw
    const scale = total > maxW ? maxW / total : 1
    const start = center ? x - (total * scale) / 2 : x
    ctx.save()
    ctx.translate(start, y)
    ctx.scale(scale, scale)
    ctx.fillStyle = p.fg
    ctx.font = font(400, size, s.headingFont, SERIF)
    ctx.fillText(word + ' ', 0, 0)
    ctx.fillStyle = p.onPhoto ? '#FFFFFF' : p.accent
    ctx.font = aFont
    ctx.fillText(accent, ww, 0)
    ctx.restore()
    return y + size * 0.5
}

function footer(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, h: number, pad: number, center = false, showDeal = false) {
    const y = h - pad - 10
    if (showDeal && c.deal) {
        // The deal, as a chip just above "Book at".
        ctx.font = font(600, 28, s.bodyFont, SANS)
        const dw = Math.min(ctx.measureText(c.deal).width + 56, w - pad * 2)
        const dx = center ? (w - dw) / 2 : pad
        ctx.fillStyle = p.faint
        roundRect(ctx, dx, y - 70 - 76, dw, 58, 29)
        ctx.fill()
        ctx.fillStyle = p.fg
        fitText(ctx, c.deal, dx + dw / 2, y - 70 - 37, dw - 40, 28, z => font(600, z, s.bodyFont, SANS), 'center')
    }
    const label = 'Book at ' + c.link
    ctx.font = font(600, 34, s.bodyFont, SANS)
    const tw = Math.min(ctx.measureText(label).width + 64, w - pad * 2)
    const x = center ? (w - tw) / 2 : pad
    ctx.fillStyle = p.onPhoto ? '#FFFFFF' : p.accent
    roundRect(ctx, x, y - 70, tw, 82, 41)
    ctx.fill()
    ctx.fillStyle = p.onPhoto ? '#111111' : p.accentText
    fitText(ctx, label, x + tw / 2, y - 17, tw - 48, 34, z => font(600, z, s.bodyFont, SANS), 'center')
}

function chip(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, s: GraphicStyle, p: Palette, size = 32, filled = false): number {
    ctx.font = font(500, size, s.bodyFont, SANS)
    const tw = ctx.measureText(text).width + size * 1.3
    const h = size * 1.85
    ctx.fillStyle = filled ? (p.onPhoto ? '#FFFFFF' : p.accent) : p.faint
    roundRect(ctx, x, y, tw, h, h / 2)
    ctx.fill()
    ctx.fillStyle = filled ? (p.onPhoto ? '#111111' : p.accentText) : p.fg
    ctx.fillText(text, x + size * 0.65, y + h * 0.66)
    return tw
}

/** One day on a List image: its times wrapped into lines. `more`: carried over from the image before. */
interface ListBlock { date: string; lines: string[][]; more: boolean }

/** Packs days into images: each day's times wrap into lines, and what doesn't fit goes on the next image. Pure. */
export function planList(days: { date: string; times: string[] }[], width: (t: string) => number, maxW: number, gap: number, maxLines: number, linesPerDayPadding = 0.6): ListBlock[][] {
    const pages: ListBlock[][] = [[]]
    let used = 0
    for (const d of days) {
        const lines: string[][] = []
        let x = Infinity
        for (const t of d.times) {
            const w = width(t)
            if (x + w > maxW) { lines.push([]); x = 0 }
            lines[lines.length - 1].push(t)
            x += w + gap
        }
        let more = false
        while (lines.length) {
            const room = Math.floor(maxLines - used - linesPerDayPadding)
            // Move a day to the next image rather than leave a sliver of it here.
            if (room < Math.min(lines.length, 2) && pages[pages.length - 1].length) { pages.push([]); used = 0; continue }
            const take = lines.splice(0, Math.max(1, room))
            pages[pages.length - 1].push({ date: d.date, lines: take, more })
            used += take.length + linesPerDayPadding
            more = true
        }
    }
    return pages
}

const dayLabel = (iso: string) => DateTime.fromISO(iso).toFormat('ccc LLL d')

// ─── Looks ───────────────────────────────────────────────────────────────────

function drawList(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, h: number, page: number): number {
    const pad = 90
    const tall = h > 1500
    let y = header(ctx, c, s, p, w, tall ? 240 : 100, pad)
    y = title(ctx, 'Openings', 'this week', s, p, pad, y + (tall ? 110 : 80), w - pad * 2, tall ? 132 : 112)
    ctx.fillStyle = p.soft
    fitText(ctx, c.serviceName, pad, y + 44, w - pad * 2, 36, z => font(400, z, s.bodyFont, SANS))
    y += 110
    const days = c.days.slice(0, 7)
    if (!days.length) {
        ctx.fillStyle = p.fg
        fitText(ctx, 'Fully booked: join the waitlist', pad, y + 60, w - pad * 2, 52, z => font(400, z, s.headingFont, SERIF))
    }
    const room = h - y - 260
    const size = 30
    const lineH = size * 1.85 + 12
    ctx.font = font(500, size, s.bodyFont, SANS)
    const pages = planList(days, t => ctx.measureText(t).width + size * 1.3, w - pad * 2 - 300, 12, room / lineH)
    const shown = pages[Math.min(page, pages.length - 1)]
    // One line a day: rows spread out over the image. Otherwise each day is as tall as its times.
    const simple = pages.length === 1 && shown.every(b => b.lines.length === 1)
    const rowH = Math.min(tall ? 190 : 150, room / Math.max(1, shown.length))
    for (const b of shown) {
        const blockH = simple ? rowH : (b.lines.length + 0.6) * lineH
        ctx.strokeStyle = p.faint
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke()
        const top = simple ? y + (rowH - size * 1.85) / 2 : y + lineH * 0.3
        ctx.fillStyle = p.fg
        ctx.font = font(400, Math.min(40, simple ? rowH * 0.34 : 40), s.headingFont, SERIF)
        ctx.fillText(dayLabel(b.date), pad, top + size * 1.3)
        if (b.more) { ctx.fillStyle = p.soft; ctx.font = font(400, 24, s.bodyFont, SANS); ctx.fillText('continued', pad, top + size * 1.3 + 34) }
        b.lines.forEach((line, i) => {
            let x = pad + 300
            for (const t of line) x += chip(ctx, t, x, top + i * lineH, s, p, size) + 12
        })
        y += blockH
    }
    footer(ctx, c, s, p, w, h, pad, false, true)
    return pages.length
}

function drawWeek(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, h: number, page: number): number {
    const pad = 70
    let y = header(ctx, c, s, p, w, h > 1500 ? 170 : 90, pad, true)
    y = title(ctx, 'This', 'week', s, p, w / 2, y + 70, w - pad * 2, 104, true)
    ctx.fillStyle = p.soft
    fitText(ctx, c.serviceName, w / 2, y + 40, w - pad * 2, 34, z => font(400, z, s.bodyFont, SANS), 'center')
    y += 100
    const start = c.days[0] ? DateTime.fromISO(c.days[0].date) : DateTime.now()
    const cols = Array.from({ length: 7 }, (_, i) => start.plus({ days: i }))
    const gap = 12
    const cw = (w - pad * 2 - gap * 6) / 7
    const all = Math.max(1, ...cols.map(day => c.days.find(d => d.date === day.toISODate())?.times.length ?? 0))
    // Long days use smaller rows first, then carry on to another image.
    const roomFor = h - y - 260 - 170
    const step = Math.max(44, Math.min(64, Math.floor(roomFor / all)))
    const perPage = Math.max(1, Math.floor(roomFor / step))
    const pages = Math.ceil(all / perPage)
    const at = Math.min(page, pages - 1) * perPage
    const most = Math.min(perPage, all - at)
    const ch = Math.min(h - y - 240, 170 + most * step + 20)
    if (h > 1500) y += Math.max(0, (h - y - 260 - ch) / 3)
    cols.forEach((day, i) => {
        const x = pad + i * (cw + gap)
        const times = c.days.find(d => d.date === day.toISODate())?.times ?? []
        ctx.fillStyle = times.length ? p.faint : 'rgba(0,0,0,0)'
        roundRect(ctx, x, y, cw, ch, 22)
        ctx.fill()
        ctx.strokeStyle = p.faint; ctx.lineWidth = 2; roundRect(ctx, x, y, cw, ch, 22); ctx.stroke()
        ctx.fillStyle = p.soft
        fitText(ctx, day.toFormat('ccc').toUpperCase(), x + cw / 2, y + 48, cw - 16, 24, z => font(700, z, s.bodyFont, SANS), 'center')
        ctx.fillStyle = p.fg
        fitText(ctx, day.toFormat('d'), x + cw / 2, y + 112, cw - 16, 56, z => font(400, z, s.headingFont, SERIF), 'center')
        let ty = y + 150
        for (const t of times.slice(at, at + perPage)) {
            const th = step - 10
            ctx.fillStyle = p.onPhoto ? '#FFFFFF' : p.accent
            roundRect(ctx, x + 8, ty, cw - 16, th, 14)
            ctx.fill()
            ctx.fillStyle = p.onPhoto ? '#111111' : p.accentText
            fitText(ctx, t.replace(/ (?=[AP]M)/g, '').replace(' – ', '–'), x + cw / 2, ty + th / 2 + 8, cw - 26, 24, z => font(600, z, s.bodyFont, SANS), 'center')
            ty += th + 10
        }
        if (!times.length) {
            ctx.fillStyle = p.soft
            fitText(ctx, 'Full', x + cw / 2, y + 190, cw - 16, 24, z => font(400, z, s.bodyFont, SANS), 'center')
        }
    })
    footer(ctx, c, s, p, w, h, pad, true, true)
    return pages
}

function drawMonth(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, h: number) {
    const pad = 70
    const month = DateTime.fromISO(`${c.month}-01`)
    let y = header(ctx, c, s, p, w, h > 1500 ? 170 : 80, pad, true)
    y = title(ctx, month.toFormat('LLLL'), 'openings', s, p, w / 2, y + 70, w - pad * 2, 100, true)
    y += 50
    const gap = 10
    const cw = (w - pad * 2 - gap * 6) / 7
    const weeks = Math.ceil((month.weekday % 7 + month.daysInMonth!) / 7)
    const rowH = Math.min(cw, (h - y - 330 - gap * weeks) / weeks)
    ;['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) => {
        ctx.fillStyle = p.soft
        fitText(ctx, d, pad + i * (cw + gap) + cw / 2, y + 20, cw, 26, z => font(700, z, s.bodyFont, SANS), 'center')
    })
    y += 46
    const open = new Map(c.days.filter(d => d.date.startsWith(c.month)).map(d => [d.date, d.times.length]))
    for (let day = 1; day <= month.daysInMonth!; day++) {
        const date = month.set({ day })
        const cell = (month.weekday % 7) + day - 1
        const x = pad + (cell % 7) * (cw + gap)
        const cy = y + Math.floor(cell / 7) * (rowH + gap)
        const n = open.get(date.toISODate()!) ?? 0
        const r = Math.min(cw, rowH) / 2 - 4
        if (n) {
            ctx.fillStyle = p.onPhoto ? '#FFFFFF' : p.accent
            ctx.beginPath(); ctx.arc(x + cw / 2, cy + rowH / 2, r, 0, Math.PI * 2); ctx.fill()
        }
        ctx.fillStyle = n ? (p.onPhoto ? '#111111' : p.accentText) : p.soft
        fitText(ctx, String(day), x + cw / 2, cy + rowH / 2 + 12, cw, Math.min(36, rowH * 0.36), z => font(n ? 600 : 400, z, s.bodyFont, SANS), 'center')
    }
    const total = [...open.values()].reduce((a, b) => a + b, 0)
    ctx.fillStyle = p.soft
    fitText(ctx, total ? `${c.serviceName} · ${open.size} ${open.size === 1 ? 'day' : 'days'} with openings` : `${c.serviceName} · fully booked`, w / 2, h - pad - 130, w - pad * 2, 32, z => font(400, z, s.bodyFont, SANS), 'center')
    footer(ctx, c, s, p, w, h, pad, true)
}

function drawSpotlight(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, h: number) {
    const pad = 90
    let y = header(ctx, c, s, p, w, h > 1500 ? 200 : 100, pad, true)
    const next = c.days.find(d => d.times.length)
    const mid = h / 2 - (h > 1500 ? 160 : 90)
    y = Math.max(y + 40, mid - 200)
    ctx.fillStyle = p.soft
    fitText(ctx, 'NEXT OPENING', w / 2, y, w - pad * 2, 34, z => font(700, z, s.bodyFont, SANS), 'center')
    if (!next) {
        ctx.fillStyle = p.fg
        fitText(ctx, 'Fully booked', w / 2, y + 150, w - pad * 2, 110, z => font(400, z, s.headingFont, SERIF), 'center')
    } else {
        const d = DateTime.fromISO(next.date)
        ctx.fillStyle = p.onPhoto ? '#FFFFFF' : p.accent
        fitText(ctx, next.times[0], w / 2, y + 230, w - pad * 2, 220, z => font(400, z, s.headingFont, SERIF), 'center')
        ctx.fillStyle = p.fg
        if (s.scriptFont) fitText(ctx, d.toFormat('cccc'), w / 2, y + 360, w - pad * 2, 110, z => font(400, z, s.scriptFont!, 'cursive'), 'center')
        else fitText(ctx, d.toFormat('cccc'), w / 2, y + 340, w - pad * 2, 80, z => font(400, z, s.headingFont, SERIF, true), 'center')
        ctx.fillStyle = p.soft
        fitText(ctx, `${d.toFormat('LLLL d')} · ${c.serviceName}`, w / 2, y + 430, w - pad * 2, 36, z => font(400, z, s.bodyFont, SANS), 'center')
        const more = c.days.flatMap(x => x.times.map(t => `${DateTime.fromISO(x.date).toFormat('ccc')} ${t}`)).slice(1, 4)
        if (more.length) {
            ctx.fillStyle = p.soft
            fitText(ctx, 'ALSO OPEN', w / 2, y + 540, w - pad * 2, 26, z => font(700, z, s.bodyFont, SANS), 'center')
            ctx.font = font(500, 30, s.bodyFont, SANS)
            const widths = more.map(t => ctx.measureText(t).width + 30 * 1.3)
            let x = (w - widths.reduce((a, b) => a + b + 14, -14)) / 2
            more.forEach((t, i) => { chip(ctx, t, x, y + 570, s, p, 30); x += widths[i] + 14 })
        }
    }
    footer(ctx, c, s, p, w, h, pad, true, true)
}

function drawAnnounce(ctx: CanvasRenderingContext2D, c: GraphicContent, s: GraphicStyle, p: Palette, w: number, h: number) {
    const pad = 90
    header(ctx, c, s, p, w, h > 1500 ? 200 : 100, pad, true)
    const mid = h / 2
    ctx.fillStyle = p.soft
    fitText(ctx, 'MARK YOUR CALENDAR', w / 2, mid - 230, w - pad * 2, 32, z => font(700, z, s.bodyFont, SANS), 'center')
    const words = c.announceTitle.trim().split(/\s+/)
    const last = words.pop() ?? ''
    ctx.fillStyle = p.fg
    fitText(ctx, words.join(' '), w / 2, mid - 90, w - pad * 2, 120, z => font(400, z, s.headingFont, SERIF), 'center')
    ctx.fillStyle = p.onPhoto ? '#FFFFFF' : p.accent
    if (s.scriptFont) fitText(ctx, last, w / 2, mid + 70, w - pad * 2, 170, z => font(400, z, s.scriptFont!, 'cursive'), 'center')
    else fitText(ctx, last, w / 2, mid + 50, w - pad * 2, 120, z => font(400, z, s.headingFont, SERIF, true), 'center')
    ctx.strokeStyle = p.faint; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(w / 2 - 80, mid + 130); ctx.lineTo(w / 2 + 80, mid + 130); ctx.stroke()
    ctx.fillStyle = p.fg
    fitText(ctx, c.announceWhen, w / 2, mid + 210, w - pad * 2, 50, z => font(500, z, s.bodyFont, SANS), 'center')
    footer(ctx, c, s, p, w, h, pad, true)
}

/** Draws one image of the graphic and returns how many images it takes. Load the fonts and images first. */
export function drawGraphic(canvas: HTMLCanvasElement, look: GraphicLook, format: GraphicFormat, c: GraphicContent, s: GraphicStyle, page = 0): number {
    const { w, h } = FORMATS[format]
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.textBaseline = 'alphabetic'
    const p = palette(s)
    ctx.fillStyle = s.background
    ctx.fillRect(0, 0, w, h)
    if (s.photo) {
        cover(ctx, s.photo, w, h)
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, `rgba(0,0,0,${s.photoDim * 0.85})`)
        g.addColorStop(0.5, `rgba(0,0,0,${s.photoDim})`)
        g.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, s.photoDim + 0.15)})`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
    }
    if (look === 'week') return drawWeek(ctx, c, s, p, w, h, page)
    if (look === 'month') drawMonth(ctx, c, s, p, w, h)
    else if (look === 'spotlight') drawSpotlight(ctx, c, s, p, w, h)
    else if (look === 'announce') drawAnnounce(ctx, c, s, p, w, h)
    else return drawList(ctx, c, s, p, w, h, page)
    return 1
}

/** Readable text on a color. */
export const textOn = (hex: string) => (luminance(hex) > 0.55 ? '#1A1818' : '#FFFFFF')

/** Loads a Google font into the page so the canvas can draw with it. */
export async function loadFont(family: string, weights = [400, 500, 600, 700]) {
    const id = `gf-${family.replace(/\s+/g, '-')}`
    if (!document.getElementById(id)) {
        const link = document.createElement('link')
        link.id = id
        link.rel = 'stylesheet'
        link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:ital,wght@${[...weights.map(w => `0,${w}`), '1,400'].join(';')}&display=swap`
        document.head.appendChild(link)
        await new Promise(r => { link.onload = r; link.onerror = r; setTimeout(r, 4000) })
    }
    await Promise.all([...weights, 400].map(w => document.fonts.load(`${w} 40px "${family}"`).catch(() => null)))
    await document.fonts.load(`italic 400 40px "${family}"`).catch(() => null)
}

/** Loads an image for the canvas (cross-origin, so the PNG can still be downloaded). */
export function loadImage(url: string | null): Promise<HTMLImageElement | null> {
    if (!url) return Promise.resolve(null)
    return new Promise(resolve => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => resolve(img)
        img.onerror = () => resolve(null)
        img.src = url
    })
}
