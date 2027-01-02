// Phone alerts: asks for permission, tells the website which phone this is, and
// opens the right appointment when one is tapped.

import { randomUUID } from 'expo-crypto'
import { router } from 'expo-router'
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react'
import { AppState, Platform } from 'react-native'
import { post } from './api'
import { refreshScreens, remember } from './data'
import { askPermission, canPush, listen, permission, phoneToken, type Permission, type Tapped } from './push'
import type { AlertChoices, Notifications } from './types'

type Alerts = {
  /** Null when this phone can't get alerts, or before we know. */
  state: Permission | null
  choices: AlertChoices | null
  error: string | null
  turnOn: () => Promise<Permission>
  choose: (change: Partial<AlertChoices>) => Promise<void>
}
const Ctx = createContext<Alerts>({ state: null, choices: null, error: null, turnOn: async () => 'ask', choose: async () => {} })
export const useAlerts = () => use(Ctx)

const savePhone = async (alerts?: Partial<AlertChoices>) =>
  (await post<{ alerts: AlertChoices }>('/phone', { token: await phoneToken(), platform: Platform.OS, ...(alerts ? { alerts } : {}) }, randomUUID())).alerts

/** Marks one notification as read, or all of them. */
export async function markRead(id?: string) {
  const next = await post<Notifications>('/notifications/read', id ? { id } : {}, randomUUID())
  remember('/notifications', next)
  refreshScreens()
}

export function AlertsProvider({ on, children }: { on: boolean; children: ReactNode }) {
  const [state, setState] = useState<Permission | null>(null)
  const [choices, setChoices] = useState<AlertChoices | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = useCallback(async (change?: Partial<AlertChoices>) => {
    try { setChoices(await savePhone(change)); setError(null); return true } catch { setError('Your alerts couldn’t be saved. Check your connection and try again.'); return false }
  }, [])
  // Each time the app opens: they may have changed it in the phone's Settings, and the phone's address can change.
  const check = useCallback(async () => {
    const now = await permission().catch(() => null)
    setState(now)
    if (now === 'on') await save()
  }, [save])

  useEffect(() => {
    if (!on || !canPush) { setState(null); setChoices(null); return }
    void check()
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void check() })
    const open = ({ appointmentId, notificationId }: Tapped) => {
      if (notificationId) void markRead(notificationId).catch(() => {})
      router.navigate(appointmentId ? `/appointment/${appointmentId}` : '/notifications')
    }
    const stop = listen(open, refreshScreens)
    return () => { sub.remove(); stop() }
  }, [on, check])

  const turnOn = useCallback(async () => {
    const now = await askPermission()
    setState(now)
    if (now === 'on') await save()
    return now
  }, [save])
  const choose = useCallback(async (change: Partial<AlertChoices>) => {
    const before = choices
    if (before) setChoices({ ...before, ...change })
    if (!(await save(change))) setChoices(before)
  }, [choices, save])

  return <Ctx value={{ state, choices, error, turnOn, choose }}>{children}</Ctx>
}
