// The kinds of beauty businesses on AfroAllure, and the wording each uses for
// service options. Stored in business_users.account_settings.industries
// (several allowed). Pure.

export type Industry = 'hair' | 'nails' | 'lashes' | 'makeup' | 'brows' | 'skin' | 'barber' | 'other'

export const INDUSTRIES: { id: Industry; label: string }[] = [
    { id: 'hair', label: 'Hair (braids, locs, natural hair, installs)' },
    { id: 'nails', label: 'Nails' },
    { id: 'lashes', label: 'Lashes' },
    { id: 'makeup', label: 'Makeup' },
    { id: 'brows', label: 'Brows' },
    { id: 'skin', label: 'Skin & facials' },
    { id: 'barber', label: 'Barber' },
    { id: 'other', label: 'Something else' },
]

export function parseIndustries(raw: unknown): Industry[] {
    const ids = new Set(INDUSTRIES.map(i => i.id))
    const list = Array.isArray(raw) ? raw.filter((x): x is Industry => typeof x === 'string' && ids.has(x as Industry)) : []
    return list.length ? Array.from(new Set(list)) : ['hair']
}

/** What a business calls its two option groups and its supplies. Empty = that group isn't used. */
export interface OptionLabels {
    size: string
    length: string
    supplies: string
}

export const DEFAULT_OPTION_LABELS: OptionLabels = { size: 'Size', length: 'Length', supplies: 'Hair' }

/** Starting names for each industry's options (the business can rename them). */
export const INDUSTRY_LABELS: Record<Industry, OptionLabels> = {
    hair: { size: 'Size', length: 'Length', supplies: 'Hair' },
    nails: { size: 'Shape', length: 'Length', supplies: 'Supplies' },
    lashes: { size: 'Set', length: 'Type', supplies: 'Supplies' },
    makeup: { size: 'Look', length: 'Extras', supplies: 'Supplies' },
    brows: { size: 'Style', length: 'Add-on', supplies: 'Supplies' },
    skin: { size: 'Treatment', length: 'Length', supplies: 'Products' },
    barber: { size: 'Cut', length: 'Length', supplies: 'Products' },
    other: { size: 'Option', length: 'Length', supplies: 'Supplies' },
}

/** Names offered when naming an option group. */
export const GROUP_NAME_SUGGESTIONS = ['Size', 'Length', 'Shape', 'Style', 'Set', 'Type', 'Look', 'Area', 'Volume', 'Cut', 'Treatment', 'Option']

export const labelsFor = (industries: Industry[]): OptionLabels => INDUSTRY_LABELS[industries[0] ?? 'hair'] ?? DEFAULT_OPTION_LABELS
