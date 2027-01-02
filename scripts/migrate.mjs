// Runs the database migrations that haven't run yet, oldest first.
//
//   Production: runs by itself at the end of Vercel's production build, once
//   RUN_MIGRATIONS=on is set there (see docs/deploys.md). If one fails, the
//   deploy fails and the old version of the site stays up.
//
//   Dev database:  node scripts/migrate.mjs --dev          (add --list to only look)
//
// What has run is kept in supabase_migrations.schema_migrations, the same
// table the Supabase CLI uses. supabase/baseline.sql fills it in the first time.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { pendingMigrations, readMigrations } from './migrationPlan.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIR = path.join(ROOT, 'supabase/migrations')
const DEV_REF = 'jdhvgwerexngonfufcbl'
const dev = process.argv.includes('--dev')
const listOnly = process.argv.includes('--list')

function connectionString() {
    if (!dev) return process.env.SUPABASE_CONNECTION_STRING || process.env.NEXT_PUBLIC_SUPABASE_CONNECTION_STRING
    const line = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).find(l => /^(NEXT_PUBLIC_)?SUPABASE_CONNECTION_STRING=/.test(l))
    const value = line?.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')
    if (!value?.includes(DEV_REF)) throw new Error(`.env.local is not the dev project (${DEV_REF}).`)
    return value
}

async function main() {
    if (!dev && process.env.VERCEL_ENV !== 'production') return console.log('[migrate] Not a production deploy: skipped.')
    if (!dev && process.env.RUN_MIGRATIONS !== 'on') return console.log('[migrate] RUN_MIGRATIONS is not "on": skipped.')
    const url = connectionString()
    if (!url) throw new Error('SUPABASE_CONNECTION_STRING is not set.')

    const migrations = readMigrations(fs.readdirSync(DIR))
    const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15_000 })
    await db.connect()
    try {
        const { rows: [{ exists }] } = await db.query("select to_regclass('supabase_migrations.schema_migrations') is not null as exists")
        const applied = exists ? (await db.query('select version from supabase_migrations.schema_migrations')).rows.map(r => r.version) : []
        if (!applied.length) throw new Error('This database has no migration history yet. Run supabase/baseline.sql in the Supabase SQL editor once, then deploy again.')

        const pending = pendingMigrations(migrations, applied)
        if (!pending.length) return console.log('[migrate] The database is up to date.')
        console.log(`[migrate] To run: ${pending.map(m => m.file).join(', ')}`)
        if (listOnly) return

        for (const m of pending) {
            // All or nothing. Gives up rather than hold up bookings while waiting for a busy table.
            await db.query('begin')
            try {
                await db.query("set local lock_timeout = '10s'; set local statement_timeout = '120s'")
                await db.query("select pg_advisory_xact_lock(hashtext('afroallure_migrations'))")
                const done = await db.query('select 1 from supabase_migrations.schema_migrations where version = $1', [m.version])
                if (!done.rowCount) {
                    await db.query(fs.readFileSync(path.join(DIR, m.file), 'utf8'))
                    await db.query('insert into supabase_migrations.schema_migrations (version, name) values ($1, $2)', [m.version, m.name])
                }
                await db.query('commit')
            } catch (err) {
                await db.query('rollback').catch(() => {})
                throw new Error(`${m.file} failed and was undone: ${err.message}`)
            }
            console.log(`[migrate] Done: ${m.file}`)
        }
    } finally {
        await db.end().catch(() => {})
    }
}

main().catch(err => {
    console.error(`[migrate] ${err.message}`)
    process.exit(1)
})
