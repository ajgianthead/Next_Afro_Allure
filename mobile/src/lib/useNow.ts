import type { DateTime } from 'luxon'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { nowIn } from './format'

/** The time where the business is, kept current while the screen is open. */
export function useNow(tz: string): DateTime {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick(n => n + 1), 30_000)
    const sub = AppState.addEventListener('change', s => { if (s === 'active') tick(n => n + 1) })
    return () => { clearInterval(timer); sub.remove() }
  }, [])
  return nowIn(tz)
}
