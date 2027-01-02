import { DateTime } from 'luxon'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { Month } from '@/components/Month'
import { SpanFields } from '@/components/TimeField'
import { Button, Card, goBack, Grow, Muted, Problem, Row, Screen, Sub, T, Toggle } from '@/components/ui'
import { remember, useSchedule, useSend } from '@/lib/data'
import { at, clock, dayName, fullName, isOff, nowIn } from '@/lib/format'
import { useAccount } from '@/lib/session'
import { C } from '@/lib/theme'
import type { Hours, Span } from '@/lib/types'

export default function BlockTime() {
  const { business: { timezone: tz } } = useAccount()
  const params = useLocalSearchParams<{ date?: string }>()
  const now = nowIn(tz)
  const [day, setDay] = useState<DateTime>(() => { const d = DateTime.fromISO(params.date ?? '', { zone: tz }); return (d.isValid && d > now ? d : now).startOf('day') })
  const [month, setMonth] = useState(() => day.startOf('month'))
  const [allDay, setAllDay] = useState(false)
  // Starts at the next full hour, for an hour.
  const [span, setSpan] = useState<Span>(() => { const h = Math.min(now.hour + 1, 22); return [h * 60, (h + 1) * 60] })
  const { send, busy, error } = useSend()
  const list = useSchedule(month.startOf('week'), month.endOf('month').plus({ weeks: 1 }))

  const booked = (list.data ?? []).filter(a => !isOff(a))
  const on = (d: DateTime) => booked.filter(a => at(a.start, tz).hasSame(d, 'day'))
  const [from, to] = allDay ? [0, 1440] : span
  const minuteOf = (iso: string) => { const d = at(iso, tz); return d.hasSame(day, 'day') ? d.hour * 60 + d.minute : d < day ? 0 : 1440 }
  const hit = on(day).filter(a => minuteOf(a.start) < to && minuteOf(a.end) > from)
  const wrong = !allDay && span[1] <= span[0] ? 'The end has to be after the start.' : null
  const turn = (by: number) => { const m = month.plus({ months: by }); setMonth(m); setDay(m < now ? now.startOf('day') : m) }

  const save = async () => {
    const next = await send<Hours[]>('/hours/block', { date: day.toISODate(), ...(allDay ? { allDay } : { span }) })
    if (next) { remember('/hours', next); goBack() }
  }

  return (
    <Screen title="Block time" footer={<Button label={allDay ? 'Take this day off' : 'Block this time'} kind="coral" disabled={!!wrong} busy={!!busy} onPress={save} style={{ flex: 1 }} />}>
      <Month month={month} day={day} now={now} busy={d => on(d).length} onDay={setDay} onTurn={turn} />
      <Sub>{dayName(day)}</Sub>
      <Card style={{ paddingVertical: 6 }}><Toggle label="All day" on={allDay} onChange={setAllDay} /></Card>
      {!allDay && <SpanFields span={span} onChange={setSpan} />}
      {list.data && !wrong && (
        <Card><Row gap={12} style={{ alignItems: 'flex-start' }}><Icon name={hit.length ? 'cal' : 'check'} size={20} width={2.2} color={hit.length ? C.red : C.green} />
          <Grow>{!hit.length ? <T>{`You have no appointments ${allDay ? 'this day' : 'at this time'}.`}</T> : (
            <><T w={600}>{hit.length === 1 ? 'You have an appointment then' : `You have ${hit.length} appointments then`}</T>
              {hit.map(a => <Muted key={a.id}>{`${fullName(a.client)}, ${clock(at(a.start, tz))}`}</Muted>)}
              <Muted style={{ marginTop: 4 }}>Blocking time doesn’t cancel or move them.</Muted></>
          )}</Grow></Row></Card>
      )}
      <Problem message={wrong ?? error} />
      <Muted size={14.5}>{`Clients won’t be able to book ${allDay ? 'on this day' : 'while this time is blocked'}.`}</Muted>
    </Screen>
  )
}
