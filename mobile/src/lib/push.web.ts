// Only for previewing the app in a browser: behaves like a phone that can get
// alerts, but none arrive. `window.previewTap` stands in for tapping one.
export const canPush = true
export type Permission = 'on' | 'ask' | 'blocked'
const KEY = 'preview-alerts'
export const permission = async () => (window.localStorage.getItem(KEY) as Permission | null) ?? 'ask'
export const askPermission = async (): Promise<Permission> => { window.localStorage.setItem(KEY, 'on'); return 'on' }
export const phoneToken = async () => 'ExponentPushToken[browser-preview-0000000]'
export const stopPush = async () => {}
export const setBadge = async (_n: number) => {}
export type Tapped = { appointmentId?: string; notificationId?: string }
export function listen(onTap: (t: Tapped) => void, onArrive: () => void) {
  Object.assign(window, { previewTap: onTap, previewArrive: onArrive })
  return () => {}
}
