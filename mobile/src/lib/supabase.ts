import { createClient } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import { authStorage } from './storage'

/** Used for signing in only. Everything else goes through the website's API (api.ts). */
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

// Phones pause timers in the background, so keep the sign-in fresh only while the app is open.
AppState.addEventListener('change', state => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
