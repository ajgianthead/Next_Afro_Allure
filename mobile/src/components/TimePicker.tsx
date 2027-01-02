import { DateTime } from 'luxon'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useLoad } from '@/lib/data'
import { at, clock, dayName, duration, nowIn, rangePath } from '@/lib/format'
import { C } from '@/lib/theme'
import type { Appointment } from '@/lib/types'
import { Card, Chip, Grow, IconButton, Muted, Problem, Row, Sub, T, Title } from './ui'

const OPEN = 6, CLOSE = 22, STEP = 30
const PARTS = [{ name: 'Morning', from: 0, to: 12 }, { name: 'Afternoon', from: 12, to: 17 }, { name: 'Evening', from: 17, to: 24 }]
const key = (d: DateTime) => d.toISODate()!

/**
 * Picks a day and start time. Shows every half hour that doesn't run into
 * something already booked; the business can book outside its usual hours. The
 * website checks again when it's saved. Opens on the day of `near`, if that's ahead.
 */
export function TimePicker({ tz, minutes, value, onChange, ignoreId, near }: { tz: string; minutes: number; value: DateTime | null; onChange: (start: DateTime | null) => void; ignoreId?: string; near?: DateTime }) {
  const now = nowIn(tz)
  const [day, setDay] = useState(() => (near && near > now ? near : now).startOf('day'))
  const [month, setMonth] = useState(() => day.startOf('month'))
  const list = useLoad<Appointment[]>(rangePath(month.startOf('week'), month.endOf('month').plus({ weeks: 1 })))
  const taken = (list.data ?? []).filter(a => a.id !== ignoreId && (a.status === 'CONFIRMED' || a.status === 'PENDING')).map(a => ({ from: at(a.start, tz), to: at(a.end, tz) }))
  const free = (s: DateTime) => s > now && !taken.some(t => s < t.to && s.plus({ minutes }) > t.from)

  const times = Array.from({ length: ((CLOSE - OPEN) * 60) / STEP }, (_, i) => day.set({ hour: OPEN + Math.floor((i * STEP) / 60), minute: (i * STEP) % 60 })).filter(free)
  const blanks = month.weekday - 1, count = month.daysInMonth ?? 30
  const choose = (d: DateTime) => { setDay(d); if (!value?.hasSame(d, 'day')) onChange(null) }
  const nudge = (by: number) => value && onChange(value.plus({ minutes: by }))
  // A day off the shown month has no times loaded for it, so changing month also drops the time.
  const turn = (by: number) => { const m = month.plus({ months: by }); setMonth(m); choose(m < now ? now.startOf('day') : m) }

  return (
    <View style={{ gap: 12 }}>
      <Row gap={8}><Grow><Title size={23}>{month.toFormat(month.year === now.year ? 'LLLL' : 'LLLL yyyy')}</Title></Grow>
        {month > now.startOf('month') && <IconButton icon="left" label="Previous month" onPress={() => turn(-1)} />}<IconButton icon="right" label="Next month" onPress={() => turn(1)} /></Row>
      <Card style={{ paddingHorizontal: 8, paddingVertical: 12 }}>
        <Row gap={0} style={{ marginBottom: 6 }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Muted size={13}>{d}</Muted></View>)}</Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={{ width: `${100 / 7}%` }} />)}
          {Array.from({ length: count }, (_, i) => month.plus({ days: i })).map(d => {
            const past = d < now.startOf('day'), on = d.hasSame(day, 'day'), busy = taken.filter(t => t.from.hasSame(d, 'day')).length
            return (
              <Pressable key={key(d)} disabled={past} onPress={() => choose(d)} accessibilityRole="button" accessibilityLabel={`${d.toFormat('cccc, LLLL d')}${busy ? `, ${busy} booked` : ''}`} accessibilityState={{ selected: on, disabled: past }}
                style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 40, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : 'transparent' }}>
                  <T size={15.5} w={on ? 700 : 500} color={on ? C.white : past ? '#A39B93' : C.ink} lines={1}>{d.day}</T>
                  <View style={{ width: Math.min(busy * 6, 18), height: 3, borderRadius: 2, backgroundColor: on ? C.coral : C.gold }} />
                </View>
              </Pressable>
            )
          })}
        </View>
      </Card>
      <Sub>{dayName(day)}</Sub>
      {list.error && !list.data && <Problem message="We couldn’t check what’s already booked. You can still pick a time, and we’ll check it when you save." />}
      {times.length === 0 && <Muted>{day.hasSame(now, 'day') ? 'No times are left today. Pick another day.' : 'This day is full. Pick another day.'}</Muted>}
      {PARTS.map(p => {
        const part = times.filter(t => t.hour >= p.from && t.hour < p.to)
        return part.length > 0 && (
          <View key={p.name} style={{ gap: 7 }}><Muted size={13.5}>{p.name}</Muted>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{part.map(t => <Chip key={t.toMillis()} label={clock(t)} on={value?.toMillis() === t.toMillis()} onPress={() => onChange(t)} style={{ width: '23.5%', paddingHorizontal: 0 }} />)}</View></View>
        )
      })}
      {value && (
        <Card style={{ paddingVertical: 8 }}>
          <Row gap={8}><Grow><T w={600}>{`${clock(value)} to ${clock(value.plus({ minutes }))}`}</T><Muted size={13.5}>Adjust by 5 minutes</Muted></Grow>
            <Chip label="−5" onPress={() => nudge(-5)} /><Chip label="+5" onPress={() => nudge(5)} /></Row>
          {!free(value) && <Muted size={13.5} style={{ color: C.red, marginTop: 6 }}>{value <= now ? 'That time has passed.' : 'This runs into another appointment.'}</Muted>}
        </Card>
      )}
    </View>
  )
}

export const LengthPicker = ({ minutes, onChange }: { minutes: number; onChange: (m: number) => void }) => (
  <Row gap={8} style={{ minHeight: 48 }}><Grow><T size={15.5} w={600}>How long</T><Muted size={13.5}>{duration(minutes)}</Muted></Grow>
    <Chip label="−15" disabled={minutes <= 15} onPress={() => onChange(Math.max(15, minutes - 15))} /><Chip label="+15" disabled={minutes >= 960} onPress={() => onChange(minutes + 15)} /></Row>
)
