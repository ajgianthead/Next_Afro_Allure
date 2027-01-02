import { beforeEach, describe, expect, it, vi } from 'vitest'

// Who's signed in, the one update in the table, and what was written.
let admin: { id: string; email: string } | null = null
let stored: any = null
const writes: { table: string; op: string; row?: any }[] = []

vi.mock('@/lib/auth/requireFounder', () => ({ adminUser: async () => admin }))
vi.mock('@/app/utils/supabase/admin', () => ({
    createAdminClient: () => ({
        from: (table: string) => {
            const write = (op: string) => (row?: any) => { writes.push({ table, op, row }); return chain }
            const chain: any = {
                insert: write('insert'), update: write('update'), delete: write('delete'),
                single: async () => ({ data: { id: 'u1' }, error: null }),
                maybeSingle: async () => ({ data: stored, error: null }),
                then: (resolve: (v: unknown) => void) => resolve({ data: [{ id: 'u1' }], error: null }),
            }
            for (const m of ['select', 'eq', 'is', 'not', 'order', 'limit']) chain[m] = () => chain
            return chain
        },
    }),
}))

const a = await import('./adminActions')
const input = { title: 'T', intro: 'I', body: '## Row' }

beforeEach(() => { writes.length = 0; admin = { id: 'a', email: 'admin@example.com' }; stored = null })

describe('admin update actions', () => {
    it('refuse anyone who isn’t an admin, and write nothing', async () => {
        admin = null
        for (const call of [() => a.saveUpdateAction(null, input), () => a.publishUpdateAction('u1'), () => a.unpublishUpdateAction('u1'), () => a.deleteUpdateAction('u1')]) {
            expect(await call()).toEqual({ ok: false, error: 'Not allowed.' })
        }
        expect(writes).toHaveLength(0)
    })
    it('saves a new draft without publishing it', async () => {
        expect(await a.saveUpdateAction(null, input)).toEqual({ ok: true, data: { id: 'u1' } })
        expect(writes[0]).toMatchObject({ op: 'insert', row: { title: 'T', updated_by: 'admin@example.com' } })
        expect(writes[0].row).not.toHaveProperty('published_at')
    })
    it('won’t publish an unfinished update or blank out a live one', async () => {
        stored = { id: 'u1', title: 'T', intro: '', body: 'x', published_at: null }
        expect((await a.publishUpdateAction('u1')).ok).toBe(false)
        stored.published_at = '2027-01-01T00:00:00Z'
        expect((await a.saveUpdateAction('u1', { ...input, body: '' })).ok).toBe(false)
        expect(writes).toHaveLength(0)
    })
    it('taking one down doesn’t show the earlier one again to those who saw it', async () => {
        stored = { id: 'older', title: 'T', intro: 'I', body: 'x', published_at: '2027-01-01T00:00:00Z' }
        expect((await a.unpublishUpdateAction('u1')).ok).toBe(true)
        expect(writes).toContainEqual({ table: 'business_users', op: 'update', row: { last_update_seen: 'older' } })
    })
})
