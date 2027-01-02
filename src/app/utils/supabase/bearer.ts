/**
 * The companion app's sign-in token from an Authorization header. Only things
 * shaped like a Supabase token count, so other services' headers (webhook
 * secrets, API keys) never turn into a sign-in attempt. Supabase checks the
 * token itself on every use.
 */
export function bearerToken(header: string | null | undefined): string | null {
    return header?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1] ?? null
}
