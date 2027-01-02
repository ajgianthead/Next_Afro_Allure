import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, Modal, Platform, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FullWindowOverlay } from 'react-native-screens'
import { unlock, unlockName } from '@/lib/faceId'
import { getPref, setPref } from '@/lib/prefs'
import { useSession } from '@/lib/session'
import { C } from '@/lib/theme'
import { Icon } from './Icon'
import { Button, T, Title } from './ui'

/** A quick look at another app doesn't lock this one. */
const AWAY_MS = 60_000

type LockState = { name: string | null; on: boolean; set: (on: boolean) => Promise<void> }
const Ctx = createContext<LockState>({ name: null, on: false, set: async () => {} })
export const useLock = () => use(Ctx)

/** Locks the app with Face ID once it's been away for a minute, and hides it in the app switcher. */
export function LockProvider({ on: signedIn, children }: { on: boolean; children: ReactNode }) {
  const [name, setName] = useState<string | null>(null)
  const [on, setOn] = useState(() => getPref('lock'))
  const [locked, setLocked] = useState(() => signedIn && getPref('lock'))
  // Opened locked: nothing behind the lock is drawn at all until it's unlocked.
  const [opened, setOpened] = useState(!locked)
  const [hidden, setHidden] = useState(false)
  const asking = useRef(false), leftAt = useRef<number | null>(null)

  useEffect(() => { void unlockName().then(setName) }, [])
  useEffect(() => { if (!signedIn) { setOn(false); setLocked(false); setOpened(true) } }, [signedIn])

  const ask = useCallback(async () => {
    if (asking.current) return
    asking.current = true
    const ok = await unlock('Unlock AfroAllure')
    asking.current = false
    if (ok) { leftAt.current = null; setLocked(false); setOpened(true) }
  }, [])
  useEffect(() => { if (locked && AppState.currentState === 'active') void ask() }, [locked, ask])

  useEffect(() => {
    if (!signedIn || !on) { setHidden(false); return }
    const sub = AppState.addEventListener('change', s => {
      // Face ID's own prompt also makes the app inactive.
      setHidden(s !== 'active' && !asking.current)
      if (s === 'background') leftAt.current ??= Date.now()
      if (s !== 'active') return
      void unlockName().then(setName)
      if (leftAt.current && Date.now() - leftAt.current >= AWAY_MS) setLocked(true)
      leftAt.current = null
    })
    return () => sub.remove()
  }, [signedIn, on])

  const set = useCallback(async (next: boolean) => {
    // Turning it on has to work once first, so nobody locks themselves out.
    if (next) { asking.current = true; const ok = await unlock('Turn on the app lock'); asking.current = false; if (!ok) return }
    setPref('lock', next); setOn(next)
  }, [])

  const cover = signedIn && (locked ? <LockScreen name={name} onUnlock={ask} /> : hidden ? <View style={{ flex: 1, backgroundColor: C.ink }} /> : null)
  return (
    <Ctx value={{ name, on, set }}>
      {opened ? <>{children}{cover && <Over>{cover}</Over>}</> : <LockScreen name={name} onUnlock={ask} />}
    </Ctx>
  )
}

/** On top of everything, including sheets that are open. */
function Over({ children }: { children: ReactNode }) {
  const full = <View accessibilityViewIsModal style={StyleSheet.absoluteFill}>{children}</View>
  if (Platform.OS === 'ios') return <FullWindowOverlay>{full}</FullWindowOverlay>
  return <Modal visible animationType="none" statusBarTranslucent onRequestClose={() => {}}>{full}</Modal>
}

function LockScreen({ name, onUnlock }: { name: string | null; onUnlock: () => void }) {
  const inset = useSafeAreaInsets(), { signOut } = useSession()
  return (
    <View style={{ flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 30, paddingBottom: inset.bottom }}>
      <View style={{ width: 112, height: 112, borderRadius: 14, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}><Icon name={name === 'Face ID' ? 'face' : 'lock'} size={62} /></View>
      <Title size={31} style={{ color: C.white, textAlign: 'center' }}>Welcome back</Title>
      <T size={16} color="#CFC6B8" style={{ textAlign: 'center', marginBottom: 26 }}>Your clients and earnings stay private.</T>
      <Button label={name ? `Unlock with ${name}` : 'Unlock'} kind="coral" onPress={onUnlock} style={{ alignSelf: 'stretch' }} />
      <Button label="Sign in again instead" kind="bare" onPress={() => void signOut()} style={{ alignSelf: 'stretch' }} />
    </View>
  )
}
