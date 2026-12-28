// Prospect site codes and links. No imports: the claim-expiry task uses it.

/** A random, URL-safe code (12 characters ≈ 59 bits; 32 ≈ 157 bits for claim tokens). */
export function randomCode(length = 12): string {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
    const bytes = new Uint8Array(length)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, b => alphabet[b % alphabet.length]).join('')
}

export const previewPath = (code: string) => `/preview/${code}`
export const claimPath = (code: string, token?: string | null) => `/claim/${code}${token ? `?t=${encodeURIComponent(token)}` : ''}`

