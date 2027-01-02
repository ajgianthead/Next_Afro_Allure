import Constants, { ExecutionEnvironment } from 'expo-constants'
import * as Device from 'expo-device'
import { Platform } from 'react-native'

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId

/** Alerts need our own build of the app on a real phone. Expo Go can't get them, so the app hides them there. */
export const canPush = Device.isDevice && !!projectId && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient

// Loaded only when it can work: Expo Go complains about it otherwise.
const N = () => require('expo-notifications') as typeof import('expo-notifications')

/** `blocked`: they said no before, so only the phone's own Settings can turn it on. */
export type Permission = 'on' | 'ask' | 'blocked'
const read = (p: { granted: boolean; canAskAgain: boolean }): Permission => (p.granted ? 'on' : p.canAskAgain ? 'ask' : 'blocked')
export const permission = async () => read(await N().getPermissionsAsync())
export const askPermission = async () => read(await N().requestPermissionsAsync())

/** This phone's address for alerts. */
export async function phoneToken() {
  if (Platform.OS === 'android') await N().setNotificationChannelAsync('default', { name: 'Bookings and payments', importance: N().AndroidImportance.HIGH })
  return (await N().getExpoPushTokenAsync({ projectId })).data
}

/** Stops alerts reaching this phone, even with no connection. */
export const stopPush = async () => { if (canPush) { await N().unregisterForNotificationsAsync().catch(() => {}); await setBadge(0) } }
export const setBadge = async (n: number) => { if (canPush) await N().setBadgeCountAsync(n).catch(() => false) }

export type Tapped = { appointmentId?: string; notificationId?: string }

/** Calls back when an alert is tapped, including the tap that opened the app, and when one arrives while it's open. */
export function listen(onTap: (t: Tapped) => void, onArrive: () => void) {
  if (!canPush) return () => {}
  const n = N()
  n.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }) })
  const word = (v: unknown) => (typeof v === 'string' ? v : undefined)
  const tap = (r: ReturnType<typeof n.getLastNotificationResponse>) => {
    if (!r) return
    const d = r.notification.request.content.data ?? {}
    n.clearLastNotificationResponse()
    onTap({ appointmentId: word(d.appointmentId), notificationId: word(d.notificationId) })
  }
  tap(n.getLastNotificationResponse())
  const a = n.addNotificationResponseReceivedListener(tap), b = n.addNotificationReceivedListener(onArrive)
  return () => { a.remove(); b.remove() }
}
