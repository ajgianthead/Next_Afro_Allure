import { describe, expect, it } from 'vitest'
import { canonicalHostRedirect } from './canonicalHost'

const after = { flag: 'on', appOrigin: 'https://afroallure.co', root: 'afroallure.co', method: 'GET', search: '' }
const go = (host: string, pathname: string, over: Partial<typeof after> = {}) => canonicalHostRedirect({ ...after, host, pathname, ...over })

describe('canonicalHostRedirect', () => {
    it('sends beta and www to the apex, keeping the path and query', () => {
        expect(go('beta.afroallure.co', '/for-businesses', { search: '?utm_source=ig' })).toBe('https://afroallure.co/for-businesses?utm_source=ig')
        expect(go('www.afroallure.co', '/')).toBe('https://afroallure.co/')
        expect(go('BETA.afroallure.co:443', '/pricing')).toBe('https://afroallure.co/pricing')
    })

    it('does nothing while the flag is off (the default)', () => {
        expect(go('beta.afroallure.co', '/', { flag: undefined })).toBeNull()
        expect(go('beta.afroallure.co', '/', { flag: 'off' })).toBeNull()
        expect(go('beta.afroallure.co', '/', { flag: 'true' })).toBeNull()
    })

    it('never redirects webhooks or domain-verification files', () => {
        expect(go('beta.afroallure.co', '/api/webhook/subscriptions')).toBeNull()
        expect(go('beta.afroallure.co', '/api/webhook/connected_accounts')).toBeNull()
        expect(go('beta.afroallure.co', '/.well-known/apple-developer-merchantid-domain-association')).toBeNull()
    })

    it('leaves POSTs alone (a 301 would turn them into GETs)', () => {
        expect(go('beta.afroallure.co', '/dashboard', { method: 'POST' })).toBeNull()
        expect(go('beta.afroallure.co', '/dashboard', { method: 'HEAD' })).toBe('https://afroallure.co/dashboard')
    })

    it('leaves the apex, stylist subdomains and other hosts alone', () => {
        expect(go('afroallure.co', '/')).toBeNull()
        expect(go('kayla.afroallure.co', '/')).toBeNull()
        expect(go('my-app.vercel.app', '/')).toBeNull()
    })

    it('never loops: off while NEXT_PUBLIC_BASE_URL still points at beta or www', () => {
        expect(go('beta.afroallure.co', '/', { appOrigin: 'https://beta.afroallure.co' })).toBeNull()
        expect(go('www.afroallure.co', '/', { appOrigin: 'https://beta.afroallure.co' })).toBeNull()
        expect(go('beta.afroallure.co', '/', { appOrigin: 'https://www.afroallure.co' })).toBeNull()
    })
})
