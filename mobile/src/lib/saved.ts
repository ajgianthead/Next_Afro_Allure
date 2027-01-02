// What stays on the phone so the schedule can be seen without a connection: the
// account, and three weeks of appointments (name, service, time and what's owed;
// never a phone number or email). Deleted on sign-out.

import type { DateTime } from 'luxon'
import { deleteFile, readFile, writeFile } from './file'
import type { Account, Appointment } from './types'

type Schedule = { from: number; to: number; at: number; items: Appointment[] }
/** Goes up when the saved shape changes, so an older file is ignored. */
const V = 1
type Saved = { v: typeof V; user: string; account: Account; schedule?: Schedule }

let saved: Saved | null | undefined

function read(): Saved | null {
  if (saved !== undefined) return saved
  try {
    const s = JSON.parse(readFile() ?? 'null') as Saved | null
    saved = s?.v === V && s.user && s.account ? s : null
  } catch { saved = null }
  return saved
}
// Saving is a bonus: a full phone mustn't stop the app from working.
function write(next: Saved) {
  saved = next
  try { writeFile(JSON.stringify(next)) } catch { /* Shown from memory until the app closes. */ }
}

export const savedAccount = (user: string) => { const s = read(); return s?.user === user ? s.account : null }
export const keepAccount = (user: string, account: Account) => { const s = read(); write({ ...(s?.user === user ? s : {}), v: V, user, account }) }

export function keepSchedule(from: DateTime, to: DateTime, items: Appointment[]) {
  const s = read()
  if (s) write({ ...s, schedule: { from: from.toMillis(), to: to.toMillis(), at: Date.now(), items } })
}

/** Saved appointments between two moments, if all of it was saved. `some` accepts only the start being saved. */
export function savedBetween(from: DateTime, to: DateTime, some = false) {
  const s = read()?.schedule, a = from.toMillis(), b = to.toMillis()
  if (!s || a < s.from || a >= s.to || (!some && b > s.to)) return null
  return { at: s.at, items: s.items.filter(x => Date.parse(x.start) < b && Date.parse(x.end) > a) }
}
export const savedAppointment = (id: string) => read()?.schedule?.items.find(a => a.id === id)

export function forgetSaved() {
  saved = null
  try { deleteFile() } catch { /* Nothing was there. */ }
}
