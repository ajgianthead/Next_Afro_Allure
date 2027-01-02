import { AppointmentRow } from '@/components/appointments'
import { Card, Muted, Screen, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import { useAccount } from '@/lib/session'
import type { Appointment } from '@/lib/types'

export default function Requests() {
  const { business: { timezone: tz } } = useAccount()
  const list = useLoad<Appointment[]>('/appointments?requests=open')
  return (
    <Screen title="Booking requests" refreshing={list.refreshing} onRefresh={list.refresh}>
      <Muted size={15}>Clients aren’t booked until you accept.</Muted>
      {!list.data ? <Waiting error={list.error} retry={list.refresh} /> : list.data.length
        ? list.data.map((a, i) => <AppointmentRow key={a.id} a={a} tz={tz} index={i} withDay />)
        : <Card><Muted size={15}>No requests are waiting for you.</Muted></Card>}
    </Screen>
  )
}
