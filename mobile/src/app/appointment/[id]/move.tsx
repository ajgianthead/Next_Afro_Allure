import type { DateTime } from 'luxon'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { LengthPicker, TimePicker } from '@/components/TimePicker'
import { Button, Card, Muted, Problem, Screen, T, Waiting } from '@/components/ui'
import { remember, useLoad, useSend } from '@/lib/data'
import { at, timeRange } from '@/lib/format'
import { useAccount } from '@/lib/session'
import type { AppointmentDetail } from '@/lib/types'

export default function Move() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { business: { timezone: tz } } = useAccount()
  const { data: a, error, refresh } = useLoad<AppointmentDetail>(`/appointments/${id}`)
  const { send, busy, error: problem } = useSend()
  const [start, setStart] = useState<DateTime | null>(null)
  const [length, setLength] = useState<number | null>(null)
  if (!a) return <Screen title="Move appointment"><Waiting error={error} retry={refresh} /></Screen>

  const minutes = length ?? Math.max(15, Math.round(at(a.end, tz).diff(at(a.start, tz), 'minutes').minutes))
  const move = async () => {
    if (!start) return
    const next = await send<AppointmentDetail>(`/appointments/${id}/reschedule`, { start: start.toUTC().toISO(), end: start.plus({ minutes }).toUTC().toISO() })
    if (next) { remember(`/appointments/${id}`, next); router.back() }
  }
  return (
    <Screen title="Move appointment" footer={<Button label={`Move and tell ${a.client.firstName || 'the client'}`} kind="coral" disabled={!start} busy={!!busy} onPress={move} style={{ flex: 1 }} />}>
      <Problem message={problem} />
      <Card><Muted>Now</Muted><T size={16} w={600} style={{ marginTop: 3 }}>{`${at(a.start, tz).toFormat('ccc, LLL d')}, ${timeRange(a, tz)}`}</T></Card>
      <Card style={{ paddingVertical: 8 }}><LengthPicker minutes={minutes} onChange={setLength} /></Card>
      <TimePicker tz={tz} minutes={minutes} value={start} onChange={setStart} ignoreId={id} near={at(a.start, tz)} />
    </Screen>
  )
}
