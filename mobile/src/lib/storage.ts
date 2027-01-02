import * as SecureStore from 'expo-secure-store'

// Keeps the sign-in in the phone's Keychain. Some iPhones refuse values over
// about 2 KB and a sign-in can be bigger, so it's saved in numbered pieces.
// The main entry says which pieces are current and is written last: if saving
// is cut short, the old sign-in is still whole.

const PIECE = 1800
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

const head = async (key: string) => {
  const m = /^([ab]):(\d+)$/.exec((await SecureStore.getItemAsync(key, opts)) ?? '')
  return m ? { set: m[1] as 'a' | 'b', count: Number(m[2]) } : null
}
/** Clears every piece of a set, including any left by a save that was cut short. */
const MOST = 12
const drop = async (key: string, set: 'a' | 'b') => {
  for (let i = 0; i < MOST; i++) await SecureStore.deleteItemAsync(`${key}.${set}${i}`, opts)
}

export const authStorage = {
  async getItem(key: string) {
    const h = await head(key)
    if (!h) return null
    const parts = await Promise.all(Array.from({ length: h.count }, (_, i) => SecureStore.getItemAsync(`${key}.${h.set}${i}`, opts)))
    return parts.some(p => p === null) ? null : parts.join('')
  },
  async setItem(key: string, value: string) {
    // One byte per letter, so pieces are never bigger than they look. It's JSON, which reads \u the same.
    const safe = value.replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
    const old = await head(key)
    const set = old?.set === 'a' ? 'b' : 'a'
    const count = Math.ceil(safe.length / PIECE)
    if (count > MOST) throw new Error('Sign-in is too big to save')
    for (let i = 0; i < count; i++) await SecureStore.setItemAsync(`${key}.${set}${i}`, safe.slice(i * PIECE, (i + 1) * PIECE), opts)
    await SecureStore.setItemAsync(key, `${set}:${count}`, opts)
    if (old) await drop(key, old.set)
  },
  async removeItem(key: string) {
    await SecureStore.deleteItemAsync(key, opts)
    await drop(key, 'a')
    await drop(key, 'b')
  },
}
