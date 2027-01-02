import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { ApiError, get } from './api'
import { forgetEverything } from './data'
import { forgetSaved, keepAccount, savedAccount } from './saved'
import { savedUserId, signOutHere, supabase } from './supabase'
import type { Account } from './types'

type State =
  | { at: 'loading' }
  | { at: 'signedOut' }
  | { at: 'problem'; message: string; noBusiness: boolean }
  | { at: 'ready'; account: Account }

type Session = { state: State; retry: () => void; signOut: () => Promise<void> }
const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined)
  const [state, setState] = useState<State>({ at: 'loading' })
  const latest = useRef(0)

  useEffect(() => {
    // Supabase warns against waiting on its own calls in here, so this only notes who it is.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && session)) setUserId(session?.user.id ?? null)
      // Opening with no connection also gives nobody here, but the sign-in is still saved.
      else if (event === 'INITIAL_SESSION') void savedUserId().then(setUserId)
    })
    // Don't wait for the connection to find out who this is.
    void savedUserId().then(id => { if (id) setUserId(now => (now === undefined ? id : now)) })
    return () => data.subscription.unsubscribe()
  }, [])

  const load = useCallback(async () => {
    if (!userId) return
    const mine = ++latest.current
    try {
      const account = await get<Account>('/me')
      if (mine !== latest.current) return
      keepAccount(userId, account)
      setState({ at: 'ready', account })
    } catch (e) {
      if (mine !== latest.current) return
      const err = e as ApiError
      // Already in and just lost the connection: stay where they are.
      setState(s => (s.at === 'ready' && err.code !== 'no_business' ? s : { at: 'problem', message: err.message, noBusiness: err.code === 'no_business' }))
    }
  }, [userId])

  useEffect(() => {
    if (userId === undefined) return
    latest.current++
    forgetEverything()
    if (userId === null) { forgetSaved(); setState({ at: 'signedOut' }); return }
    // Opens straight away with what was saved for this person, then checks for changes.
    const account = savedAccount(userId)
    if (!account) forgetSaved()
    setState(account ? { at: 'ready', account } : { at: 'loading' })
    void load()
  }, [userId, load])

  // What they can use may have changed while the app was in the background.
  useEffect(() => {
    if (!userId) return
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void load() })
    return () => sub.remove()
  }, [userId, load])

  const retry = useCallback(() => { setState(s => (s.at === 'ready' ? s : { at: 'loading' })); void load() }, [load])
  const signOut = useCallback(async () => { await signOutHere(); setUserId(null) }, [])

  return <Ctx value={{ state, retry, signOut }}>{children}</Ctx>
}

export function useSession() {
  const s = use(Ctx)
  if (!s) throw new Error('useSession needs SessionProvider')
  return s
}

/** The signed-in account. Only for screens behind the sign-in. */
export function useAccount() {
  const { state } = useSession()
  return state.at === 'ready' ? state.account : EMPTY
}

// Screens can draw once more while signing out.
const EMPTY: Account = {
  email: null, business: { id: '', name: '', bookingUrl: '', timezone: 'America/New_York' },
  features: { payments: false, analytics: false, loyalty: false, deposits: false }, needsTerms: false, minAppVersion: '0.0.0',
}
