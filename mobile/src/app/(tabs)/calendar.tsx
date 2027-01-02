import { DateTime } from 'luxon'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { openAppointment } from '@/components/appointments'
import { Icon } from '@/components/Icon'
import { Button, Card, Grow, IconButton, Line, Muted, Num, Problem, Row, Screen, Segments, T, Title, Waiting } from '@/components/ui'
import { OfflineBanner } from '@/components/Offline'
import { useLoad, useSchedule } from '@/lib/data'
import { at, clock, duration, fullName, isBooked, isOff, money, timeRange } from '@/lib/format'
import { planFor, spanText } from '@/lib/hours'
import { useAccount } from '@/lib/session'
import { C, TONES } from '@/lib/theme'
import type { Appointment, Hours, Span } from '@/lib/types'
import { useNow } from '@/lib/useNow'

const HOUR = 56
const GREY = { bar: '#B9AD9A', fill: '#F0EADF' }

export default function Calendar() {
  const { business: { timezone: tz } } = useAccount()
  const now = useNow(tz)
  const params = useLocalSearchParams<{ day?: string }>()
  const [view, setView] = useState<'day' | 'week'>('day')
  const [picked, setPicked] = useState<string | null>(null)
  // Coming from a day on Today opens that day.
  useEffect(() => {
    if (!params.day) return
    setPicked(params.day); setView('day')
    router.setParams({ day: undefined })
  }, [params.day])

  const chosen = picked ? DateTime.fromISO(picked, { zone: tz }) : now
  const day = (chosen.isValid ? chosen : now).startOf('day'), week = day.startOf('week')
  const days = Array.from({ length: 7 }, (_, i) => week.plus({ days: i }))
  const list = useSchedule(week, week.plus({ weeks: 1 }))
  // The main schedule's breaks and days off. The calendar works without it.
  const hours = useLoad<Hours[]>('/hours').data?.[0]
  const plan = hours && planFor(hours, day)
  const all = (list.data ?? []).filter(a => !isOff(a))
  const on = (d: DateTime) => all.filter(a => at(a.start, tz).hasSame(d, 'day'))
  const shown = (view === 'day' ? on(day) : all).filter(isBooked)
  const minutes = shown.reduce((n, a) => n + at(a.end, tz).diff(at(a.start, tz), 'minutes').minutes, 0)
  const owed = shown.reduce((n, a) => n + a.balanceCents, 0)
  const move = (weeks: number) => setPicked(day.plus({ weeks }).toISODate())
  const end = week.plus({ days: 6 })

  return (
    <Screen tab refreshing={list.refreshing} onRefresh={list.refresh}>
      <Row gap={8}>
        <Grow><Title size={27}>{view === 'day' ? day.toFormat(day.year === now.year ? 'LLLL' : 'LLL yyyy') : `${week.toFormat('LLL d')} to ${end.toFormat(end.month === week.month ? 'd' : 'LLL d')}`}</Title></Grow>
        <IconButton icon="left" label="Previous week" onPress={() => move(-1)} /><IconButton icon="right" label="Next week" onPress={() => move(1)} />
        {!day.hasSame(now, view) && <Button label="Today" kind="line" onPress={() => setPicked(null)} style={{ minHeight: 44, paddingHorizontal: 12 }} />}
      </Row>
      <Segments value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
      {view === 'day' && (
        <Row gap={0}>
          {days.map(d => {
            const sel = d.hasSame(day, 'day'), n = on(d).length
            return (
              <Pressable key={d.toISODate()} onPress={() => setPicked(d.toISODate())} accessibilityRole="button" accessibilityLabel={`${d.toFormat('cccc, LLLL d')}, ${n} ${n === 1 ? 'appointment' : 'appointments'}`} accessibilityState={{ selected: sel }} style={{ flex: 1, minHeight: 66, alignItems: 'center', gap: 4 }}>
                <Muted size={12.5}>{d.toFormat('ccccc')}</Muted>
                <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? C.ink : 'transparent', borderWidth: d.hasSame(now, 'day') && !sel ? 1 : 0, borderColor: C.ink }}><T size={15.5} w={600} color={sel ? C.white : C.ink} lines={1}>{d.day}</T></View>
                <View style={{ width: Math.min(n * 7, 24), height: 3, borderRadius: 3, backgroundColor: sel ? C.coral : C.gold }} />
              </Pressable>
            )
          })}
        </Row>
      )}
      {!list.data ? <Waiting error={list.error} retry={list.refresh} /> : (
        <>
          {list.offline && list.savedAt ? <OfflineBanner at={list.savedAt} tz={tz} /> : <Problem message={list.error?.message} />}
          <Row gap={8} style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.sand, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 }}>
            <Icon name="clock" size={16} color={C.goldText} />
            <T size={14} w={600}>{shown.length ? `${duration(minutes)} booked` : 'Nothing booked'}</T>
            <Grow>{shown.length > 0 && <Muted lines={1}>{`${shown.length} ${shown.length === 1 ? 'appt' : 'appts'}`}</Muted>}</Grow>
            {owed > 0 && <Num size={14}>{`${money(owed)} due`}</Num>}
          </Row>
          {view === 'day' && plan?.off && <Muted style={{ textAlign: 'center' }}>Day off</Muted>}
          {view === 'day' ? <DayView items={on(day)} breaks={plan && !plan.off ? plan.breaks : []} day={day} now={now} tz={tz} /> : (
            <Card style={{ paddingVertical: 2, paddingHorizontal: 12 }}>
              {days.map((d, i) => <WeekRow key={d.toISODate()} d={d} items={on(d)} first={i === 0} today={d.hasSame(now, 'day')} tz={tz} open={() => { setPicked(d.toISODate()); setView('day') }} />)}
            </Card>
          )}
        </>
      )}
    </Screen>
  )
}

const toneOf = (a: Appointment, i: number) => (a.status === 'COMPLETED' || a.status === 'NO_SHOW' ? GREY : TONES[i % TONES.length])
const spoken = (a: Appointment, tz: string) => `${fullName(a.client)}, ${a.service}, ${timeRange(a, tz)}${a.requestExpiresAt ? ', waiting for your answer' : ''}`

function WeekRow({ d, items, first, today, tz, open }: { d: DateTime; items: Appointment[]; first: boolean; today: boolean; tz: string; open: () => void }) {
  return (
    <>
      {!first && <Line />}
      <Row gap={12} style={{ paddingVertical: 10 }}>
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Open ${d.toFormat('cccc, LLLL d')}`} style={{ width: 40, alignItems: 'center', alignSelf: 'flex-start' }}>
          <Muted size={13}>{d.toFormat('ccc')}</Muted>
          <View style={{ width: 34, height: 34, borderRadius: 17, marginTop: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: today ? C.ink : 'transparent' }}><T size={15.5} w={600} color={today ? C.white : C.ink} lines={1}>{d.day}</T></View>
        </Pressable>
        <Grow style={{ gap: 6 }}>
          {items.length === 0 && <Muted size={14.5}>Nothing booked</Muted>}
          {items.map((a, i) => (
            <Pressable key={a.id} onPress={() => openAppointment(a.id)} accessibilityRole="button" accessibilityLabel={spoken(a, tz)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingLeft: 15, paddingRight: 12, borderRadius: 8, overflow: 'hidden', backgroundColor: toneOf(a, i).fill }}>
              <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: toneOf(a, i).bar }} />
              <Grow><T size={14} w={600} lines={1}>{fullName(a.client)}</T></Grow><T size={14}>{clock(at(a.start, tz))}</T>
            </Pressable>
          ))}
        </Grow>
      </Row>
    </>
  )
}

function DayView({ items, breaks, day, now, tz }: { items: Appointment[]; breaks: { span: Span; blocked: boolean }[]; day: DateTime; now: DateTime; tz: string }) {
  // Where each sits on the day, in hours. Past midnight stops at the bottom.
  const blocks = items.map((a, i) => {
    const s = at(a.start, tz), e = at(a.end, tz)
    const from = s.hour + s.minute / 60
    return { a, i, from, to: e.hasSame(s, 'day') ? Math.max(e.hour + e.minute / 60, from + 0.25) : 24, lane: 0, lanes: 1 }
  })
  // Two at the same time sit side by side.
  for (const b of blocks) {
    const before = blocks.filter(o => o.i < b.i && o.from < b.to && o.to > b.from)
    while (before.some(o => o.lane === b.lane)) b.lane++
  }
  for (const b of blocks) b.lanes = 1 + Math.max(...blocks.filter(o => o.from < b.to && o.to > b.from).map(o => o.lane))

  const first = Math.min(8, ...blocks.map(b => Math.floor(b.from))), last = Math.max(19, ...blocks.map(b => Math.ceil(b.to)))
  const line = now.hour + now.minute / 60
  return (
    <View style={{ height: (last - first) * HOUR + 8 }}>
      {Array.from({ length: last - first + 1 }, (_, i) => first + i).map(h => (
        <View key={h} style={{ position: 'absolute', left: 0, right: 0, top: (h - first) * HOUR, borderTopWidth: 1, borderTopColor: C.sand }}>{h < last && <Muted size={12.5} style={{ marginTop: 3 }}>{`${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`}</Muted>}</View>
      ))}
      <View style={{ position: 'absolute', left: 52, right: 0, top: 0, bottom: 0 }}>
        {/* Under the appointments, so one booked over a break still shows. */}
        {breaks.map(({ span, blocked }) => ({ a: Math.max(span[0] / 60, first), b: Math.min(span[1] / 60, last), span, name: blocked ? 'Blocked' : 'Break' })).filter(({ a, b }) => b > a).map(({ a, b, span, name }) => (
          <Pressable key={span.join('-')} onPress={() => router.push('/availability')} accessibilityRole="button" accessibilityLabel={`${name}, ${spanText(span)}`}
            style={{ position: 'absolute', left: 0, right: 0, top: (a - first) * HOUR + 2, height: (b - a) * HOUR - 4, borderRadius: 8, overflow: 'hidden', paddingLeft: 15, paddingRight: 10, paddingVertical: b - a < 0.8 ? 2 : 7, backgroundColor: GREY.fill }}>
            <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: GREY.bar }} />
            <Row gap={8}><Grow><T size={14} w={600} color={C.warm} lines={1}>{name}</T></Grow><T size={13} color={C.warm} lines={1}>{spanText(span)}</T></Row>
          </Pressable>
        ))}
        {blocks.map(({ a, i, from, to, lane, lanes }) => {
          const tall = (to - from) * HOUR - 4
          return (
            <Pressable key={a.id} onPress={() => openAppointment(a.id)} accessibilityRole="button" accessibilityLabel={spoken(a, tz)}
              style={({ pressed }) => ({ position: 'absolute', left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%`, top: (from - first) * HOUR + 2, height: tall, borderRadius: 8, overflow: 'hidden', paddingLeft: 15, paddingRight: 10, paddingVertical: tall < 40 ? 2 : 7, backgroundColor: toneOf(a, i).fill, opacity: pressed ? 0.7 : 1, borderWidth: a.requestExpiresAt ? 1 : 0, borderStyle: 'dashed', borderColor: C.ink })}>
              <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: toneOf(a, i).bar }} />
              <Row gap={8}><Grow><T size={14.5} w={600} lines={1}>{fullName(a.client)}</T></Grow>{lanes === 1 && <T size={13} w={600} lines={1}>{timeRange(a, tz)}</T>}</Row>
              {tall >= 46 && <T size={13.5} lines={1}>{a.requestExpiresAt ? `${a.service} · Request` : a.service}</T>}
            </Pressable>
          )
        })}
      </View>
      {day.hasSame(now, 'day') && line >= first && line <= last && <View pointerEvents="none" style={{ position: 'absolute', left: 46, right: 0, top: (line - first) * HOUR - 1, height: 2, backgroundColor: C.coral }} />}
    </View>
  )
}
