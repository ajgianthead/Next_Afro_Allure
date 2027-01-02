// Checks the migration files in a pull request against the branch it goes into:
//   node scripts/check-migrations.mjs origin/main
//
// A migration that's already in main may have run on production, and won't run
// again. So files there can't be edited, renamed or removed, and new ones must
// have a later number than every one there.

import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { readMigrations } from './migrationPlan.mjs'

const DIR = 'supabase/migrations'
const base = process.argv[2] ?? 'origin/main'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim().split('\n').filter(Boolean)
const problems = []

try {
    const before = readMigrations(git('ls-tree', '--name-only', `${base}:${DIR}`))
    const now = readMigrations(fs.readdirSync(DIR))
    const newest = before.at(-1)?.version ?? ''
    const known = new Set(before.map(m => m.file))

    for (const line of git('diff', '--no-renames', '--name-status', base, 'HEAD', '--', DIR)) {
        const [status, file] = line.split('\t')
        if (status !== 'A') problems.push(`${file} is already in main, so it can't be changed or removed. Put the change in a new migration.`)
    }
    for (const m of now) {
        if (!known.has(m.file) && m.version <= newest) problems.push(`${m.file} needs a later number than ${newest}.`)
    }
    if (!problems.length) console.log(`Migrations are fine. New: ${now.filter(m => !known.has(m.file)).map(m => m.file).join(', ') || 'none'}`)
} catch (err) {
    problems.push(err.message)
}

for (const p of problems) console.error(process.env.GITHUB_ACTIONS ? `::error::${p}` : p)
process.exit(problems.length ? 1 : 0)
