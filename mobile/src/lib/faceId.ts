import * as Auth from 'expo-local-authentication'

/** What this phone unlocks with, in words. Null when it has no passcode at all. */
export async function unlockName(): Promise<string | null> {
  const level = await Auth.getEnrolledLevelAsync().catch(() => Auth.SecurityLevel.NONE)
  if (level === Auth.SecurityLevel.NONE) return null
  if (level === Auth.SecurityLevel.SECRET) return 'your passcode'
  const types = await Auth.supportedAuthenticationTypesAsync().catch((): Auth.AuthenticationType[] => [])
  if (process.env.EXPO_OS !== 'ios') return 'your fingerprint or face'
  return types.includes(Auth.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : 'Touch ID'
}

/** Asks for the face, fingerprint or, failing that, the phone's own passcode. */
export const unlock = async (why: string) => (await Auth.authenticateAsync({ promptMessage: why }).catch(() => ({ success: false }))).success
