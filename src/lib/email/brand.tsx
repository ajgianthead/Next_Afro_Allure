// Emails a business's clients get, in the business's look. The email is
// rendered with AfroAllure's palette, then each of its colors and fonts is
// swapped for the business's (from its booking page theme, which matches the
// website when "match my website" is on). The header shows their logo or
// name and the footer their name. The sender stays AfroAllure's no-reply
// address with no reply-to: only the look is theirs.
//
// No Next.js imports: the Trigger.dev tasks (reminders) use this too.

import * as React from 'react'
import { render } from '@react-email/render'
import type { SupabaseClient } from '@supabase/supabase-js'
import { BrandFooter, BrandHeader, type EmailBrand } from '../../../emails/components/brand'
import { DEFAULT_BOOKING_THEME, type BookingTheme } from '../../features/automatedBooking/types/theme'

export type { EmailBrand }

const HEX = /^#[0-9a-f]{6}$/i
const hex = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v) ? v : fallback)
const mediaUrl = (m: unknown): string | null => {
    const url = (m as { url?: unknown } | null)?.url
    return typeof url === 'string' && /^https:\/\//.test(url) ? url : null
}

/** A business's email look; null when it can't be read (the email keeps AfroAllure's look). */
export async function loadEmailBrand(db: SupabaseClient, businessId: string): Promise<EmailBrand | null> {
    try {
        const [{ data: biz }, { data: editor }] = await Promise.all([
            db.from('business_users').select('business_name').eq('business_id', businessId).maybeSingle(),
            db.from('web_editors').select('theme_data, builder_data, site_data').eq('business_id', businessId).maybeSingle(),
        ])
        if (!biz) return null
        const t: BookingTheme = { ...DEFAULT_BOOKING_THEME, ...((editor?.theme_data ?? {}) as Partial<BookingTheme>) }
        const logo = mediaUrl((editor?.builder_data as any)?.root?.props?.logo) ?? mediaUrl((editor?.site_data as any)?.media?.logo)
        return brandFromTheme(biz.business_name ?? 'Your appointment', t, logo)
    } catch (err) {
        console.error('email brand: could not load for', businessId, err)
        return null
    }
}

export function brandFromTheme(name: string, t: BookingTheme, logoUrl: string | null): EmailBrand {
    return {
        name,
        logoUrl,
        background: hex(t.backgroundColor, '#FAF7F2'),
        card: hex(t.cardColor, '#FFFFFF'),
        text: hex(t.textColor, '#1A1818'),
        muted: hex(t.mutedColor, '#6F6863'),
        border: hex(t.borderColor, '#E8E2D6'),
        primary: hex(t.primaryColor, '#0F0E0E'),
        primaryText: hex(t.primaryTextColor, '#FFFFFF'),
        accent: hex(t.accentColor, '#C9974A'),
        headingFont: typeof t.fontFamily === 'string' ? t.fontFamily : 'Fraunces',
        bodyFont: typeof t.bodyFontFamily === 'string' ? t.bodyFontFamily : 'Inter',
        buttonRadius: typeof t.buttonRadius === 'string' ? t.buttonRadius : '10px',
    }
}

const SERIF_STACK = `Georgia, 'Times New Roman', serif`
const SANS_STACK = `Arial, Helvetica, sans-serif`
const fontStack = (family: string, fallback: string) => `'${family.replace(/'/g, '')}', ${fallback}`

/** Swaps AfroAllure's email palette and fonts in rendered HTML for the business's. Exported for tests. */
export function recolor(html: string, b: EmailBrand): string {
    const rules: [RegExp, string][] = [
        // Backgrounds: page, cards, and the dark buttons/blocks.
        [/background-color:\s*#(FAF7F2|F7F4EF)/gi, `background-color:${b.background}`],
        [/background-color:\s*#(FFFFFF|FFF)\b/gi, `background-color:${b.card}`],
        [/background-color:\s*#(0F0E0E|1A1818|111111)/gi, `background-color:${b.primary}`],
        [/background-color:\s*#(FC6161|C9974A)/gi, `background-color:${b.primary}`],
        // Text: on dark buttons, body, muted, accents.
        [/(^|[;"\s])color:\s*#(FFFFFF|FFF|FAF7F2)\b/gi, `$1color:${b.primaryText}`],
        [/(^|[;"\s])color:\s*#(1A1818|0F0E0E|3A3532|111111|1A1714)/gi, `$1color:${b.text}`],
        [/(^|[;"\s])color:\s*#(6F6863|888888|888|9A9088)\b/gi, `$1color:${b.muted}`],
        [/(^|[;"\s])color:\s*#(C9974A|A8803F|FC6161|C83737)/gi, `$1color:${b.accent}`],
        // Lines.
        [/#(E8E2D6|F0EBE3)/gi, b.border],
        // Fonts: serif headings and sans body.
        [/font-family:\s*Georgia,\s*(&#x27;|')Times New Roman(&#x27;|'),\s*serif/gi, `font-family:${fontStack(b.headingFont, SERIF_STACK)}`],
        [/font-family:\s*Arial,\s*Helvetica,\s*sans-serif/gi, `font-family:${fontStack(b.bodyFont, SANS_STACK)}`],
        // Rounded dark buttons take the business's corners.
        [/border-radius:\s*(999px|10px)/gi, `border-radius:${b.buttonRadius}`],
    ]
    let out = html
    for (const [re, to] of rules) out = out.replace(re, to)
    return out
}

/** The business's fonts from Google Fonts (clients that support web fonts use them; others fall back). */
function fontLink(b: EmailBrand): string {
    const fam = [...new Set([b.headingFont, b.bodyFont])].map(f => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;600;700`).join('&')
    return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fam}&display=swap">`
}

/**
 * The email's HTML (and plain text) in the business's look, for Resend's
 * `html`/`text`. With no brand, AfroAllure's look.
 */
export async function brandedEmail(element: React.ReactElement, brand: EmailBrand | null): Promise<{ html: string; text: string }> {
    const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])
    if (!brand) return { html, text }
    const [header, footer] = await Promise.all([render(<BrandHeader brand={brand} />), render(<BrandFooter brand={brand} />)])
    let out = swapTable(html, 'aa-email-header', tableById(header, 'aa-brand-header'))
    out = swapTable(out, 'aa-email-footer', tableById(footer, 'aa-brand-footer'))
    // React preloads AfroAllure's logo in the <head>; the business's email doesn't show it.
    out = out.replace(/<link rel="preload" as="image" href="[^"]*logo_transparent_background\.png"\/>/g, '')
    return { html: recolor(out, brand).replace('</head>', `${fontLink(brand)}</head>`), text: brandText(text, brand) }
}

/** The plain-text version: AfroAllure's footer lines become the business's. */
function brandText(text: string, b: EmailBrand): string {
    return text
        .replace(/AfroAllure · Built for Black beauty/g, b.name)
        .replace(/© \d{4} AfroAllure, LLC · Gainesville, FL 32608/g, 'Booking by AfroAllure')
}

/** Where the <table> carrying `id` starts and ends (tables nest, so tags are counted). Exported for tests. */
export function tableRange(html: string, id: string): [number, number] | null {
    const at = html.indexOf(`id="${id}"`)
    if (at < 0) return null
    const start = html.lastIndexOf('<table', at)
    if (start < 0) return null
    const tag = /<table[\s>]|<\/table>/g
    tag.lastIndex = start
    let depth = 0
    for (let m = tag.exec(html); m; m = tag.exec(html)) {
        depth += m[0] === '</table>' ? -1 : 1
        if (depth === 0) return [start, m.index + '</table>'.length]
    }
    return null
}

const tableById = (html: string, id: string): string | null => {
    const r = tableRange(html, id)
    return r ? html.slice(r[0], r[1]) : null
}

function swapTable(html: string, id: string, replacement: string | null): string {
    const r = tableRange(html, id)
    if (!r || !replacement) return html
    return html.slice(0, r[0]) + replacement + html.slice(r[1])
}

/** Loads the brand and renders: the usual call at a send site. */
export async function businessEmail(db: SupabaseClient, businessId: string, element: React.ReactElement): Promise<{ html: string; text: string }> {
    return brandedEmail(element, await loadEmailBrand(db, businessId))
}
