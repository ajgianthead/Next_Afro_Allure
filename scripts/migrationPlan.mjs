// Decides what the database still needs. Kept apart from migrate.mjs so it can be tested.

export const FILE = /^(\d{14})_([a-z0-9_]+)\.sql$/

/** @typedef {{ version: string, name: string, file: string }} Migration */

/**
 * In order. Throws on a badly named file or a repeated version.
 * @param {string[]} files
 * @returns {Migration[]}
 */
export function readMigrations(files) {
    const list = files.filter(f => f.endsWith('.sql')).sort().map(file => {
        const m = file.match(FILE)
        if (!m) throw new Error(`"${file}" must be named like 20270108000000_what_it_does.sql`)
        return { version: m[1], name: m[2], file }
    })
    const repeated = list.find((m, i) => i > 0 && m.version === list[i - 1].version)
    if (repeated) throw new Error(`Two migrations share the number ${repeated.version}. Give one a later number.`)
    return list
}

/**
 * The migrations still to run. Throws when one is older than something already
 * run: running it now could undo a newer change, so a person has to look.
 * @param {Migration[]} migrations
 * @param {string[]} appliedVersions
 * @returns {Migration[]}
 */
export function pendingMigrations(migrations, appliedVersions) {
    const applied = new Set(appliedVersions)
    const newest = [...applied].sort().at(-1) ?? ''
    const pending = migrations.filter(m => !applied.has(m.version))
    const late = pending.filter(m => m.version < newest)
    if (late.length) throw new Error(`Older than a migration that already ran, so not run automatically: ${late.map(m => m.file).join(', ')}`)
    return pending
}
