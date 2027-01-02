import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { SpanFields } from '@/components/TimeField'
import { Button, Card, goBack, Grow, IconButton, Line, Muted, Problem, Row, Screen, Sub, T, Toggle, Waiting } from '@/components/ui'
import { remember, useLoad, useSend } from '@/lib/data'
import { DAYS, spanText } from '@/lib/hours'
import { C } from '@/lib/theme'
import type { Hours, Span } from '@/lib/types'

export default function EditDay() {
  const { day, schedule } = useLocalSearchParams<{ day: string; schedule: string }>()
  const { data, error, refresh } = useLoad<Hours[]>('/hours')
  const h = data?.find(x => x.id === schedule)
  const name = DAYS[Number(day)] ?? 'Day'
  if (!h?.week[Number(day)]) return <Screen title={name}>{data ? <Muted>This schedule was removed.</Muted> : <Waiting error={error} retry={refresh} />}</Screen>
  return <Edit h={h} day={Number(day)} name={name} />
}

function Edit({ h, day, name }: { h: Hours; day: number; name: string }) {
  const [d, setD] = useState(() => { const w = h.week[day]; return { working: w.working, hours: w.hours.length ? w.hours : [[540, 1020] as Span], breaks: w.breaks } })
  const [adding, setAdding] = useState<Span | null>(null)
  const { send, busy, error } = useSend()
  const many = `${name}s`

  const put = (key: 'hours' | 'breaks', list: Span[]) => setD(x => ({ ...x, [key]: list }))
  const sorted = [...d.hours].sort((a, b) => a[0] - b[0])
  const wrong = !d.working ? null : d.hours.some(([a, b]) => b <= a) ? 'The end has to be after the start.'
    : sorted.some((s, i) => i > 0 && s[0] < sorted[i - 1][1]) ? 'Two sets of hours overlap.'
    : adding && adding[1] <= adding[0] ? 'The break has to end after it starts.' : null
  const save = async () => {
    // A break still being chosen counts: people expect Save to keep it.
    const next = await send<Hours[]>(`/hours/${h.id}`, { day, working: d.working, hours: d.hours, breaks: adding && d.working ? [...d.breaks, adding] : d.breaks })
    if (next) { remember('/hours', next); goBack() }
  }

  return (
    <Screen title={name} footer={<Button label={`Save ${many}`} kind="coral" disabled={!!wrong} busy={!!busy} onPress={save} style={{ flex: 1 }} />}>
      <Card style={{ paddingVertical: 6 }}><Toggle label={`Working on ${many}`} on={d.working} onChange={working => setD(x => ({ ...x, working }))} /></Card>
      {d.working && (
        <>
          <Sub style={{ marginTop: 4 }}>Hours</Sub>
          {d.hours.map((s, i) => (
            <Row key={i} gap={10} style={{ alignItems: 'flex-end' }}><Grow><SpanFields span={s} onChange={x => put('hours', d.hours.map((y, j) => (j === i ? x : y)))} /></Grow>
              {d.hours.length > 1 && <IconButton icon="x" label={`Remove ${spanText(s)}`} onPress={() => put('hours', d.hours.filter((_, j) => j !== i))} />}</Row>
          ))}
          <Sub style={{ marginTop: 4 }}>Breaks</Sub>
          {d.breaks.length > 0 && (
            <Card style={{ paddingVertical: 4 }}>
              {d.breaks.map((b, i) => (
                <Grow key={`${b[0]}-${b[1]}`}>{i > 0 && <Line />}<Row gap={12} style={{ minHeight: 56 }}><Icon name="coffee" size={20} /><Grow><T size={15.5} w={600}>{spanText(b)}</T></Grow><IconButton icon="x" label={`Remove break, ${spanText(b)}`} onPress={() => put('breaks', d.breaks.filter((_, j) => j !== i))} /></Row></Grow>
              ))}
            </Card>
          )}
          {adding ? (
            <Card style={{ gap: 12 }}><SpanFields span={adding} onChange={setAdding} />
              <Row><Button label="Cancel" kind="line" onPress={() => setAdding(null)} style={{ flex: 1 }} /><Button label="Add break" disabled={adding[1] <= adding[0]} onPress={() => { put('breaks', [...d.breaks.filter(b => b[0] !== adding[0] || b[1] !== adding[1]), adding].sort((a, b) => a[0] - b[0])); setAdding(null) }} style={{ flex: 1 }} /></Row></Card>
          ) : d.breaks.length < 10 && <Button label="Add a break" icon="plus" kind="line" onPress={() => setAdding([720, 780])} />}
        </>
      )}
      <Problem message={wrong ?? error} />
      <Card><Row gap={12}><Icon name="cal" size={20} color={C.goldText} /><Grow><Muted size={14.5}>{`This changes every ${name}. Appointments already booked won’t move.`}</Muted></Grow></Row></Card>
    </Screen>
  )
}
