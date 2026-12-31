import { createAdminClient } from '@/app/utils/supabase/admin'

// Whether a column exists yet. New code ships before its migration runs on
// production; writes of new columns check this so booking keeps working in
// between (the new feature simply stays off until the column exists).
// Cached briefly, so a migration is picked up within a few minutes.

const TTL_MS = 5 * 60_000
const cache = new Map<string, { at: number; value: boolean }>()

export async function hasColumn(table: string, column: string): Promise<boolean> {
    const key = `${table}.${column}`
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value
    try {
        // Selecting a missing column errors; no rows are read.
        const { error } = await createAdminClient().from(table as any).select(column).limit(0)
        const value = !error
        cache.set(key, { at: Date.now(), value })
        return value
    } catch {
        return false
    }
}

/** `fields` without the keys whose columns don't exist yet. */
export async function onlyExistingColumns<T extends Record<string, unknown>>(table: string, fields: T, newColumns: (keyof T & string)[]): Promise<Partial<T>> {
    const out: Record<string, unknown> = { ...fields }
    for (const c of newColumns) if (c in out && !(await hasColumn(table, c))) delete out[c]
    return out as Partial<T>
}
