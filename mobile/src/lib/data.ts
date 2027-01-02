import { randomUUID } from 'expo-crypto'
import { useFocusEffect } from 'expo-router'
import type { DateTime } from 'luxon'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { ApiError, get, post } from './api'
import { rangePath } from './format'
import { keepSchedule, savedBetween } from './saved'
import type { Appointment } from './types'

// The last answer for each address, so going back to a screen is instant while
// it refreshes. Memory only; saved.ts holds the little that's kept on the phone.
const cache = new Map<string, unknown>()
/** Goes up on sign-out, so a slow answer for the last account is never kept for the next. */
let era = 0

export const forgetEverything = () => { era++; cache.clear() }
/** Loads what's on screen again, such as when an alert arrives. */
const onScreen = new Set<() => void>()
export const refreshScreens = () => onScreen.forEach(load => load())
export const remember = (path: string, data: unknown) => void cache.set(path, data)

const asError = (e: unknown) => (e instanceof ApiError ? e : new ApiError('Something went wrong. Please try again.', 'server'))

/**
 * Loads an address, and again each time its screen comes into view or the app
 * is opened again. Pass null to load nothing. `onLoad` gets each new answer.
 */
export function useLoad<T>(path: string | null, onLoad?: (data: T) => void) {
  const [, redraw] = useState(0)
  const [error, setError] = useState<{ path: string; error: ApiError } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const current = useRef(path)
  const loaded = useRef(onLoad)
  useEffect(() => { current.current = path; loaded.current = onLoad })

  const load = useCallback(async () => {
    if (!path) return
    const started = era
    try {
      const data = await get<T>(path)
      if (started !== era) return
      cache.set(path, data)
      loaded.current?.(data)
      if (current.current === path) setError(null)
    } catch (e) {
      if (started === era && current.current === path) setError({ path, error: asError(e) })
    }
    redraw(n => n + 1)
  }, [path])

  useFocusEffect(useCallback(() => {
    void load()
    const again = () => void load()
    onScreen.add(again)
    const sub = AppState.addEventListener('change', s => { if (s === 'active') again() })
    return () => { onScreen.delete(again); sub.remove() }
  }, [load]))

  const refresh = useCallback(async () => { setRefreshing(true); await load(); setRefreshing(false) }, [load])
  /** Shows an answer we already have, such as the one a change sends back. */
  const set = useCallback((next: T) => { if (path) cache.set(path, next); redraw(n => n + 1) }, [path])
  const data = path ? (cache.get(path) as T | undefined) : undefined
  return { data, error: error?.path === path ? error.error : null, refreshing, refresh, reload: load, set }
}

/**
 * The appointments between two moments. With `keep`, they're also saved on the
 * phone. Until they load, or when they can't, shows the saved ones if those
 * cover the dates; `savedAt` then says how old they are.
 */
export function useSchedule(from: DateTime, to: DateTime, keep = false) {
  const list = useLoad<Appointment[]>(rangePath(from, to), keep ? items => keepSchedule(from, to, items) : undefined)
  const offline = list.error?.code === 'offline'
  const old = list.data && !(offline && keep) ? null : savedBetween(from, to, keep && offline)
  return { ...list, data: list.data ?? old?.items, savedAt: old?.at ?? null, offline }
}

/**
 * Sends one change at a time. If the connection drops, trying the same change
 * again reuses its key, so it can't happen twice.
 */
export function useSend() {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const running = useRef(false)
  const last = useRef<{ what: string; key: string } | null>(null)

  const send = useCallback(async <T,>(path: string, body: unknown = {}): Promise<T | null> => {
    if (running.current) return null
    running.current = true
    setBusy(path)
    setError(null)
    const what = path + JSON.stringify(body)
    if (last.current?.what !== what) last.current = { what, key: randomUUID() }
    try {
      const data = await post<T>(path, body, last.current.key)
      last.current = null
      return data
    } catch (e) {
      const err = asError(e)
      // A clear "no" ends this try. Otherwise keep the key: it may have gone through.
      if (!['offline', 'server', 'in_progress', 'unknown'].includes(err.code)) last.current = null
      setError(err.message)
      return null
    } finally {
      running.current = false
      setBusy(null)
    }
  }, [])

  return { send, busy, error, clearError: useCallback(() => setError(null), []) }
}
