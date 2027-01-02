import { router } from 'expo-router'
import { Linking, Pressable, View } from 'react-native'
import { at, clock, fullName, isOff, money, phoneLink, statusPill } from '@/lib/format'
import { C, TONES } from '@/lib/theme'
import type { Appointment } from '@/lib/types'
import { Icon } from './Icon'
import { Grow, Muted, Num, T } from './ui'

export const openAppointment = (id: string) => router.push(`/appointment/${id}`)
export const text = (phone: string) => void Linking.openURL(`sms:${phoneLink(phone)}`).catch(() => {})
export const call = (phone: string) => void Linking.openURL(`tel:${phoneLink(phone)}`).catch(() => {})

/** One appointment in a list. `withDay` puts the date first, for lists across days. */
export function AppointmentRow({ a, tz, index = 0, withDay }: { a: Appointment; tz: string; index?: number; withDay?: boolean }) {
  const start = at(a.start, tz), pill = statusPill(a)
  const top = withDay ? start.toFormat('LLL d') : clock(start), under = withDay ? clock(start) : clock(at(a.end, tz))
  const done = isOff(a) || a.status === 'COMPLETED' || a.status === 'NO_SHOW'
  // Confirmed is the normal case, so only the rest is spelled out.
  const note = a.status === 'CONFIRMED' && !a.requestExpiresAt ? a.service : `${a.service} · ${pill.label}`
  const right = isOff(a) ? '' : a.paid ? 'Paid' : a.balanceCents ? money(a.balanceCents) : ''
  return (
    <Pressable onPress={() => openAppointment(a.id)} accessibilityRole="button" accessibilityLabel={`${fullName(a.client)}, ${note}, ${withDay ? start.toFormat('cccc, LLLL d') + ', ' : ''}${clock(start)}${right ? ', ' + right : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingLeft: 8, paddingRight: 14, borderWidth: 1, borderColor: C.sand, borderRadius: 12, backgroundColor: C.white, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 68, alignItems: 'flex-end' }}><T size={14} w={600} lines={1}>{top}</T><Muted size={13} lines={1}>{under}</Muted></View>
      <View style={{ width: 3, alignSelf: 'stretch', borderRadius: 3, backgroundColor: done ? '#CFC6B8' : TONES[index % TONES.length].bar }} />
      <Grow><T size={15.5} w={600} lines={1}>{fullName(a.client)}</T><Muted size={13.5} lines={1}>{note}</Muted></Grow>
      {!!right && (a.paid ? <T size={14} w={600} color={C.green}>{right}</T> : <Num size={15.5}>{right}</Num>)}
    </Pressable>
  )
}

/** Booking requests waiting, on Today. */
export function RequestBar({ requests, tz }: { requests: Appointment[]; tz: string }) {
  if (!requests.length) return null
  const first = requests[0], label = requests.length === 1 ? '1 booking request' : `${requests.length} booking requests`
  const sub = `${first.client.firstName || 'A client'} wants ${at(first.start, tz).toFormat('ccc, LLL d')}${requests.length > 1 ? `, and ${requests.length - 1} more` : ''}`
  return (
    <Pressable onPress={() => (requests.length === 1 ? openAppointment(first.id) : router.push('/requests'))} accessibilityRole="button" accessibilityLabel={`${label}. ${sub}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: '#F3B9B5', borderRadius: 12, backgroundColor: '#FFF1EF', opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center' }}><Icon name="clock" size={19} /></View>
      <Grow><T size={15.5} w={600}>{label}</T><Muted size={13.5} lines={1}>{sub}</Muted></Grow><Icon name="right" size={18} />
    </Pressable>
  )
}
