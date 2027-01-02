import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { AppointmentRow, call, text } from '@/components/appointments'
import { Button, Card, Muted, Problem, Row, Screen, Sub, T, Tan, Title, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import { at, fullName, isOff } from '@/lib/format'
import { useAccount } from '@/lib/session'
import type { Appointment, ClientDetail } from '@/lib/types'
import { useNow } from '@/lib/useNow'

export default function ClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { business: { timezone: tz } } = useAccount()
  const now = useNow(tz)
  const { data: c, error, refreshing, refresh } = useLoad<ClientDetail>(`/clients/${id}`)
  if (!c) return <Screen refreshing={refreshing} onRefresh={refresh}><Waiting error={error} retry={refresh} /></Screen>

  const next = c.appointments.filter(a => at(a.end, tz) > now && !isOff(a) && a.status !== 'COMPLETED').reverse()
  const past = c.appointments.filter(a => !next.includes(a))
  const visits = c.appointments.filter(a => a.status === 'COMPLETED').length
  const list = (title: string, rows: Appointment[]) => rows.length > 0 && <><Sub style={{ marginTop: 4 }}>{title}</Sub><View style={{ gap: 8 }}>{rows.map((a, i) => <AppointmentRow key={a.id} a={a} tz={tz} index={i} withDay />)}</View></>

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Problem message={error?.message} />
      <Tan>
        <Title size={27}>{fullName(c)}</Title>
        <T size={14} color="#5E4A2C" style={{ marginTop: 4 }}>{[c.phone, c.email, visits ? `${visits} completed ${visits === 1 ? 'visit' : 'visits'}` : null].filter(Boolean).join('\n') || 'No contact details'}</T>
        <Row gap={8} style={{ marginTop: 14 }}>
          <Button kind="glass" icon="cal" label="Book" onPress={() => router.push({ pathname: '/new-appointment', params: { client: c.id } })} style={{ flex: 1 }} />
          {!!c.phone && <><Button kind="glass" icon="msg" label="Text" onPress={() => text(c.phone!)} style={{ flex: 1 }} /><Button kind="glass" icon="phone" label="Call" onPress={() => call(c.phone!)} style={{ flex: 1 }} /></>}
        </Row>
      </Tan>
      {list('Coming up', next)}{list('Before', past)}
      {c.appointments.length === 0 && <Card><Muted size={15}>No appointments yet.</Muted></Card>}
    </Screen>
  )
}
