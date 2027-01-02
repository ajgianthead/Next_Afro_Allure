import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { AlertsCard } from '@/components/AlertsCard'
import { Icon, type IconName } from '@/components/Icon'
import { Card, Grow, IconButton, Line, Muted, Problem, Screen, Sub, T, Waiting } from '@/components/ui'
import { markRead } from '@/lib/alerts'
import { useLoad } from '@/lib/data'
import { ago, at, dayBefore } from '@/lib/format'
import { setBadge } from '@/lib/push'
import { useAccount } from '@/lib/session'
import { C } from '@/lib/theme'
import type { Notifications as Data } from '@/lib/types'
import { useNow } from '@/lib/useNow'

type Note = Data['items'][number]
const LOOK: Record<Note['kind'], { icon: IconName; bg: string }> = {
  bookings: { icon: 'cal', bg: '#F6E8D2' }, changes: { icon: 'move', bg: '#FFE1DF' }, payments: { icon: 'card', bg: '#DDF0E3' }, waitlist: { icon: 'users', bg: '#E9E3F3' },
}

export default function Notifications() {
  const { business: { timezone: tz } } = useAccount()
  const now = useNow(tz)
  const { data, error, refreshing, refresh } = useLoad<Data>('/notifications')
  const [problem, setProblem] = useState<string | null>(null)
  const unread = data?.unread
  useEffect(() => { if (unread !== undefined) void setBadge(unread) }, [unread])

  const read = (id?: string) => markRead(id).then(() => setProblem(null)).catch(() => { if (!id) setProblem('Those couldn’t be marked as read. Please try again.') })
  const open = (n: Note) => { if (!n.read) void read(n.id); if (n.appointmentId) router.push(`/appointment/${n.appointmentId}`) }
  const days = [...new Set((data?.items ?? []).map(n => at(n.at, tz).toISODate()!))]

  return (
    <Screen title="Notifications" refreshing={refreshing} onRefresh={refresh} right={!!unread && <IconButton icon="check" label="Mark all as read" onPress={() => void read()} />}>
      <AlertsCard />
      {!data ? <Waiting error={error} retry={refresh} /> : (
        <>
          <Problem message={problem ?? error?.message} />
          {data.items.length === 0 && <Card><T w={600} size={15.5}>Nothing yet</T><Muted style={{ marginTop: 4 }}>New bookings, changes and payments show up here.</Muted></Card>}
          {days.map(day => (
            <View key={day} style={{ gap: 8 }}>
              <Sub>{dayBefore(at(day, tz), now)}</Sub>
              <Card style={{ paddingVertical: 2 }}>
                {data.items.filter(n => at(n.at, tz).toISODate() === day).map((n, i) => {
                  const when = ago(at(n.at, tz), now)
                  return (
                    <View key={n.id}>{i > 0 && <Line />}
                      <Pressable onPress={() => open(n)} accessibilityRole="button" accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body} ${when}`} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingVertical: 13, opacity: pressed ? 0.6 : 1 })}>
                        <View style={{ width: 40, height: 40, borderRadius: 9, backgroundColor: n.read ? '#F3EDE3' : LOOK[n.kind].bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={LOOK[n.kind].icon} size={20} /></View>
                        <Grow style={{ gap: 2 }}><T size={15.5} w={n.read ? 500 : 600}>{n.title}</T><Muted>{n.body}</Muted><Muted size={13}>{when}</Muted></Grow>
                        {!n.read && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.coral, marginTop: 6 }} />}
                      </Pressable></View>
                  )
                })}
              </Card>
            </View>
          ))}
        </>
      )}
    </Screen>
  )
}
