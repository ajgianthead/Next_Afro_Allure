import { createClient } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import { authStorage } from './storage'

const KEY = 'afroallure-sign-in'

/** Used for signing in only. Everything else goes through the website's API (api.ts). */
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: KEY, storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

/** Who is signed in on this phone, without asking the website, so it works with no connection. */
export async function savedUserId(): Promise<string | null> {
  try { return JSON.parse((await authStorage.getItem(KEY)) ?? 'null')?.user?.id ?? null } catch { return null }
}

/**
 * Signs out on this phone only, so the website stays signed in. Supabase keeps
 * the sign-in when it can't reach the internet, so then it's removed here.
 */
export async function signOutHere() {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) await authStorage.removeItem(KEY)
}

// Phones pause timers in the background, so keep the sign-in fresh only while the app is open.
AppState.addEventListener('change', state => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
