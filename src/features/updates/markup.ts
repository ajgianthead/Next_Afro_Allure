// The markup for product updates. It's Markdown, plus a little for headings:
//
//   ## :calendar: [Calendar sync](/dashboard/booking-settings/calendar) {Growth}
//
// Each "##" heading starts a feature row: an optional :icon:, an optional link
// (the whole row opens it) and an optional {Growth} badge. What follows, up to
// the next "##", is the row's text. Text before the first "##" sits on top.

export const UPDATE_ICONS = ['requests', 'website', 'scheduling', 'refunds', 'deals', 'share', 'calendar', 'messages', 'payments', 'clients', 'gift', 'phone', 'speed', 'fix', 'new'] as const
export type UpdateIcon = typeof UPDATE_ICONS[number]

export interface UpdateSection {
    icon: UpdateIcon
    title: string
    href: string | null
    growth: boolean
    /** Markdown. */
    body: string
}

/** Only pages on this site and normal web or email links. */
export function safeHref(href: string | null | undefined): string | null {
    const h = (href ?? '').trim()
    return /^(\/(?![/\\])|https?:\/\/|mailto:)/i.test(h) ? h : null
}

function parseHeading(text: string): Omit<UpdateSection, 'body'> {
    let rest = text.trim()
    const growth = /\{growth\}\s*$/i.test(rest)
    if (growth) rest = rest.replace(/\{growth\}\s*$/i, '').trim()
    let icon: UpdateIcon = 'new'
    const named = rest.match(/^:([a-z]+):\s*/i)
    if (named && (UPDATE_ICONS as readonly string[]).includes(named[1].toLowerCase())) {
        icon = named[1].toLowerCase() as UpdateIcon
        rest = rest.slice(named[0].length)
    }
    const link = rest.match(/^\[(.+)\]\(([^()\s]+)\)$/)
    return { icon, growth, title: link ? link[1] : rest, href: link ? safeHref(link[2]) : null }
}

export function parseUpdate(markup: string): { lead: string; sections: UpdateSection[] } {
    const lead: string[] = []
    const sections: (Omit<UpdateSection, 'body'> & { lines: string[] })[] = []
    let inCode = false
    for (const line of markup.split(/\r?\n/)) {
        if (/^\s*```/.test(line)) inCode = !inCode
        const heading = inCode ? null : line.match(/^##\s+(\S.*)$/)
        if (heading) sections.push({ ...parseHeading(heading[1]), lines: [] })
        else (sections.at(-1)?.lines ?? lead).push(line)
    }
    return {
        lead: lead.join('\n').trim(),
        sections: sections.map(({ lines, ...s }) => ({ ...s, body: lines.join('\n').trim() })),
    }
}
