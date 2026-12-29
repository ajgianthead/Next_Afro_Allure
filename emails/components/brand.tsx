import * as React from 'react'

/**
 * How an email a business's clients get looks: the business's name, logo,
 * colors and fonts (from its booking page, which matches its website when
 * "match my website" is on). Emails still come from AfroAllure's no-reply
 * address; only the look is theirs. Null: AfroAllure's own look.
 */
export interface EmailBrand {
    name: string
    /** Absolute URL of their logo image, if they have one. */
    logoUrl: string | null
    background: string
    card: string
    text: string
    muted: string
    border: string
    primary: string
    primaryText: string
    accent: string
    /** Google Fonts families (heading, body). */
    headingFont: string
    bodyFont: string
    /** Button corners, e.g. "12px". */
    buttonRadius: string
}

const BrandContext = React.createContext<EmailBrand | null>(null)

export const EmailBrandProvider = BrandContext.Provider
export const useEmailBrand = () => React.useContext(BrandContext)
