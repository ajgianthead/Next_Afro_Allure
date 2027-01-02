import * as SecureStore from 'expo-secure-store'

// Small choices for this phone, such as whether the app locks.
type Pref = 'lock' | 'alerts-asked'
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
const name = (p: Pref) => `afroallure-${p}`

export const getPref = (p: Pref) => { try { return SecureStore.getItem(name(p), opts) === 'on' } catch { return false } }
export function setPref(p: Pref, on: boolean) {
  try { if (on) SecureStore.setItem(name(p), 'on', opts); else void SecureStore.deleteItemAsync(name(p), opts).catch(() => {}) } catch { /* Stays as it was. */ }
}
