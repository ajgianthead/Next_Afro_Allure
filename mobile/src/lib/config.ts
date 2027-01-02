import Constants from 'expo-constants'
import { Platform } from 'react-native'

const need = (name: string, value: string | undefined) => {
  if (!value) throw new Error(`${name} is missing. Copy mobile/.env.example to mobile/.env.local and fill it in.`)
  return value
}

// Expo swaps these in when it builds the app, so each has to be written out in full.
export const SUPABASE_URL = need('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL)
export const SUPABASE_KEY = need('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)

/** While developing: the website running on the same computer as Expo, which a phone on the same Wi-Fi can reach. */
const devSite = () => {
  // The browser preview isn't told the address, but it was opened from it.
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? (Platform.OS === 'web' ? window.location.hostname : undefined)
  return __DEV__ && host ? `http://${host}:3000` : undefined
}

export const SITE = need('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL || devSite()).replace(/\/$/, '')
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0'
