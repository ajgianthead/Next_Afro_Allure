import { beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

let middleware: (req: NextRequest) => Promise<Response>

beforeAll(async () => {
    process.env.NEXT_PUBLIC_BOOKING_ROOT_DOMAIN = 'afroallure.co'
    process.env.NEXT_PUBLIC_BASE_URL = 'https://beta.afroallure.co'
    vi.resetModules()
    middleware = (await import('./middleware')).middleware
})

const req = (url: string, method = 'GET') => new NextRequest(url, { method, headers: { host: new URL(url).host } })
const rewrite = (res: Response) => res.headers.get('x-middleware-rewrite')
const location = (res: Response) => res.headers.get('location')

describe('business subdomain middleware', () => {
    it('serves the booking site from the subdomain', async () => {
        expect(rewrite(await middleware(req('https://kayla.afroallure.co/')))).toBe('https://kayla.afroallure.co/business/kayla')
        expect(rewrite(await middleware(req('https://kayla.afroallure.co/book?service=1')))).toBe('https://kayla.afroallure.co/business/kayla/book?service=1')
    })

    it('leaves the app (beta) and other reserved subdomains alone', async () => {
        const res = await middleware(req('https://beta.afroallure.co/dashboard'))
        expect(rewrite(res)).toBeNull()
        expect(location(res)).toBeNull()
        expect(rewrite(await middleware(req('https://reminder.afroallure.co/')))).toBeNull()
    })

    it('sends app pages on a business subdomain back to the app', async () => {
        expect(location(await middleware(req('https://kayla.afroallure.co/dashboard')))).toBe('https://beta.afroallure.co/dashboard')
        expect(location(await middleware(req('https://kayla.afroallure.co/business/kayla/edit')))).toBe('https://beta.afroallure.co/business/kayla/edit')
    })

    it('does not rewrite static files or API calls', async () => {
        const res = await middleware(req('https://kayla.afroallure.co/images/logo.png'))
        expect(rewrite(res)).toBeNull()
        expect(rewrite(await middleware(req('https://kayla.afroallure.co/api/account')))).toBeNull()
    })

    it('cleans up /business/<self> paths on the subdomain', async () => {
        expect(location(await middleware(req('https://kayla.afroallure.co/business/kayla/book')))).toBe('https://kayla.afroallure.co/book')
    })

    it('redirects old app-domain links to the subdomain (GET only, not the editor)', async () => {
        expect(location(await middleware(req('https://beta.afroallure.co/business/kayla/book')))).toBe('https://kayla.afroallure.co/book')
        expect(location(await middleware(req('https://beta.afroallure.co/business/kayla/book', 'POST')))).toBeNull()
        expect(location(await middleware(req('https://beta.afroallure.co/business/kayla/edit')))).toBeNull()
    })
})

describe('domain move redirects (CANONICAL_HOST_REDIRECT)', () => {
    const load = async (env: Record<string, string | undefined>) => {
        Object.assign(process.env, { NEXT_PUBLIC_BOOKING_ROOT_DOMAIN: 'afroallure.co', NEXT_PUBLIC_BASE_URL: 'https://afroallure.co', ...env })
        for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]
        vi.resetModules()
        return (await import('./middleware')).middleware
    }

    it('redirects beta and www to the apex with a 301 once turned on', async () => {
        const mw = await load({ CANONICAL_HOST_REDIRECT: 'on' })
        const res = await mw(req('https://beta.afroallure.co/business/kayla/book?service=1'))
        expect(res.status).toBe(301)
        expect(location(res)).toBe('https://afroallure.co/business/kayla/book?service=1')
        expect(location(await mw(req('https://www.afroallure.co/pricing')))).toBe('https://afroallure.co/pricing')
        // Stylist subdomains are unaffected.
        expect(rewrite(await mw(req('https://kayla.afroallure.co/')))).toBe('https://kayla.afroallure.co/business/kayla')
    })

    it('does nothing by default', async () => {
        const mw = await load({ CANONICAL_HOST_REDIRECT: undefined })
        const res = await mw(req('https://beta.afroallure.co/pricing'))
        expect(location(res)).toBeNull()
    })
})
