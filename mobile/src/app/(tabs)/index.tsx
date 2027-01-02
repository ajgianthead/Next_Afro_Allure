import { router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import { AlertsCard } from '@/components/AlertsCard'
import { Bell } from '@/components/Bell'
import { AppointmentRow, call, openAppointment, RequestBar, text } from '@/components/appointments'
import { Button, Grow, IconButton, Muted, Problem, Row, Screen, Sub, T, Tan, Title, Waiting } from '@/components/ui'
import { OfflineBanner, OfflineNote } from '@/components/Offline'
import { useLoad, useSchedule } from '@/lib/data'
import { at, clock, dayName, fullName, isBooked, money, untilStart } from '@/lib/format'
import { useAccount } from '@/lib/session'
import { C } from '@/lib/theme'
import type { Appointment, AppointmentDetail } from '@/lib/types'
import { useNow } from '@/lib/useNow'

const hello = (hour: number) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')

export default function Today() {
  const { business: { timezone: tz } } = useAccount()
  const now = useNow(tz), week = now.startOf('week')
  // This week for the strip, and the next two for "Coming up".
  const list = useSchedule(week, week.plus({ weeks: 3 }), true)
  const requests = useLoad<Appointment[]>('/appointments?requests=open')

  const booked = (list.data ?? []).filter(isBooked)
  const on = (day: typeof now) => booked.filter(a => at(a.start, tz).hasSame(day, 'day'))
  const today = on(now)
  const waiting = today.filter(a => (a.status === 'CONFIRMED' || a.status === 'PENDING') && at(a.end, tz) > now)
  const next = waiting[0], later = waiting.slice(1), earlier = today.filter(a => !waiting.includes(a))
  const coming = booked.filter(a => at(a.start, tz) > now.endOf('day')).slice(0, 4)
  const toCollect = today.reduce((n, a) => n + a.balanceCents, 0)
  const refresh = () => void Promise.all([list.refresh(), requests.refresh()])

  // Comes back by itself once there's a connection.
  const { offline, reload } = list, reloadRequests = requests.reload
  useEffect(() => {
    if (!offline) return
    const timer = setInterval(() => { void reload(); void reloadRequests() }, 20_000)
    return () => clearInterval(timer)
  }, [offline, reload, reloadRequests])

  if (offline && list.data && list.savedAt) {
    return (
      <Screen tab refreshing={list.refreshing} onRefresh={refresh}>
        <OfflineBanner at={list.savedAt} tz={tz} />
        <View><Title>Today’s schedule</Title><Muted size={14.5} style={{ marginTop: 2 }}>{now.toFormat('cccc, LLLL d')}</Muted></View>
        {today.length ? <View style={{ gap: 8 }}>{today.map((a, i) => <AppointmentRow key={a.id} a={a} tz={tz} index={i} />)}</View> : <Muted size={15.5}>Nothing was booked today.</Muted>}
        {coming.length > 0 && <List title="Coming up" rows={coming} tz={tz} withDay />}
        <OfflineNote />
        <Button label="Try again" kind="line" busy={list.refreshing} onPress={refresh} />
      </Screen>
    )
  }

  return (
    <Screen tab refreshing={list.refreshing} onRefresh={refresh}>
      <Row><Grow><Title>{hello(now.hour)}</Title><Muted size={14.5} style={{ marginTop: 2 }}>{`${now.toFormat('cccc, LLLL d')}${list.savedAt ? ' · Updating…' : ''}`}</Muted></Grow><Bell /></Row>
      {!list.data ? <Waiting error={list.error} retry={refresh} /> : (
        <>
          {/* Older information stays up when a refresh fails, but says so. */}
          <Problem message={list.error?.message} />
          <Row gap={5}>
            {Array.from({ length: 7 }, (_, i) => week.plus({ days: i })).map(d => {
              const on7 = d.hasSame(now, 'day'), n = on(d).length, appts = `${n} ${n === 1 ? 'appt' : 'appts'}`
              return (
                <Pressable key={d.toISODate()} onPress={() => router.navigate({ pathname: '/calendar', params: { day: d.toISODate()! } })} accessibilityRole="button" accessibilityLabel={`${d.toFormat('cccc, LLLL d')}, ${n} ${n === 1 ? 'appointment' : 'appointments'}`}
                  style={{ flex: on7 ? 2.4 : 1, minHeight: 60, borderRadius: 10, borderWidth: 1, borderColor: on7 ? C.ink : C.sand, backgroundColor: on7 ? C.ink : C.white, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={15.5} w={600} lines={1} color={on7 ? C.white : C.ink}>{on7 ? d.toFormat('LLL d') : d.day}</T>
                  <T size={12.5} lines={1} color={on7 ? C.sand : C.warm}>{on7 ? `${d.toFormat('ccc')}, ${appts}` : d.toFormat('ccccc')}</T>
                </Pressable>
              )
            })}
          </Row>
          {next ? <Next a={next} tz={tz} now={now} /> : (
            <Tan>
              <Title size={27}>{today.length ? 'All done for today' : 'Nothing booked today'}</Title>
              <T style={{ marginTop: 6 }}>{coming[0] ? `Your next appointment is ${dayName(at(coming[0].start, tz))} at ${clock(at(coming[0].start, tz))}.` : 'Nothing is booked in the next two weeks.'}</T>
              <Button label="Share your openings" icon="share" onPress={() => router.push('/openings')} style={{ marginTop: 16 }} />
            </Tan>
          )}
          <AlertsCard once />
          <RequestBar requests={requests.data ?? []} tz={tz} />
          {later.length > 0 && <List title="Later today" note={toCollect ? `${money(toCollect)} to collect today` : ''} rows={later} tz={tz} from={1} />}
          {earlier.length > 0 && <List title="Earlier today" rows={earlier} tz={tz} />}
          {coming.length > 0 && later.length === 0 && <List title="Coming up" rows={coming} tz={tz} withDay />}
          {!next && <Button label="Add an appointment" icon="plus" kind="line" onPress={() => router.push('/new-appointment')} />}
        </>
      )}
    </Screen>
  )
}

function List({ title, note, rows, tz, withDay, from = 0 }: { title: string; note?: string; rows: Appointment[]; tz: string; withDay?: boolean; from?: number }) {
  return (
    <>
      <Row style={{ marginTop: 4 }}><Grow><Sub>{title}</Sub></Grow>{!!note && <Muted>{note}</Muted>}</Row>
      <View style={{ gap: 8 }}>{rows.map((a, i) => <AppointmentRow key={a.id} a={a} tz={tz} index={i + from} withDay={withDay} />)}</View>
    </>
  )
}

function Next({ a, tz, now }: { a: Appointment; tz: string; now: ReturnType<typeof useNow> }) {
  // Lists leave out phone numbers, so the next client's is looked up on its own.
  const phone = useLoad<AppointmentDetail>(`/appointments/${a.id}`).data?.client.phone
  const start = at(a.start, tz)
  return (
    <Tan>
      <T size={14} w={600} color="#5E4A2C">{start <= now ? 'Happening now' : 'Next appointment'}</T>
      <Title size={27} style={{ marginTop: 5 }}>{fullName(a.client)}</Title>
      <T style={{ marginTop: 5 }}>{`${a.service} at ${clock(start)}, ${untilStart(start, now)}`}</T>
      <Row gap={8} style={{ marginTop: 14 }}>
        <Button label="Open" onPress={() => openAppointment(a.id)} style={{ flex: 1 }} />
        {!!phone && <><IconButton glass icon="msg" label={`Text ${a.client.firstName}`} onPress={() => text(phone)} /><IconButton glass icon="phone" label={`Call ${a.client.firstName}`} onPress={() => call(phone)} /></>}
      </Row>
    </Tan>
  )
}
