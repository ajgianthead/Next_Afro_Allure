import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { pendingMigrations, readMigrations } from './migrationPlan.mjs'

const three = readMigrations(['20270102000000_b.sql', '20270101000000_a.sql', 'notes.md', '20270103000000_c.sql'])
const files = (list: { file: string }[]) => list.map(m => m.file)

describe('migrations', () => {
    it('runs the ones that haven’t run, oldest first', () => {
        expect(files(pendingMigrations(three, ['20270101000000']))).toEqual(['20270102000000_b.sql', '20270103000000_c.sql'])
        expect(pendingMigrations(three, three.map(m => m.version))).toEqual([])
    })
    it('stops when one is older than something that already ran', () => {
        expect(() => pendingMigrations(three, ['20270101000000', '20270103000000'])).toThrow(/20270102000000_b/)
    })
    it('ignores history from another branch that isn’t in this one', () => {
        expect(pendingMigrations(three, [...three.map(m => m.version), '20270201000000'])).toEqual([])
    })
    it('rejects bad names and repeated numbers', () => {
        expect(() => readMigrations(['add_column.sql'])).toThrow(/named like/)
        expect(() => readMigrations(['20270101000000_a.sql', '20270101000000_b.sql'])).toThrow(/share/)
    })
    it('reads every file in the repo, and the first-time setup knows each one up to when it was written', () => {
        const baseline = readFileSync('supabase/baseline.sql', 'utf8')
        for (const m of readMigrations(readdirSync('supabase/migrations'))) {
            if (m.version <= '20270108000000') expect(baseline).toContain(`'${m.version}', '${m.name}'`)
        }
    })
})
