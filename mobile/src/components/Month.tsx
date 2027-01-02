import type { DateTime } from 'luxon'
import { Pressable, View } from 'react-native'
import { C } from '@/lib/theme'
import { Card, Grow, IconButton, Muted, Row, T, Title } from './ui'

/** A month to pick a day from. Past days are off; a gold bar shows how busy a day is. */
export function Month({ month, day, now, busy, onDay, onTurn }: { month: DateTime; day: DateTime; now: DateTime; busy: (d: DateTime) => number; onDay: (d: DateTime) => void; onTurn: (by: number) => void }) {
  return (
    <>
      <Row gap={8}><Grow><Title size={23}>{month.toFormat(month.year === now.year ? 'LLLL' : 'LLLL yyyy')}</Title></Grow>
        {month > now.startOf('month') && <IconButton icon="left" label="Previous month" onPress={() => onTurn(-1)} />}<IconButton icon="right" label="Next month" onPress={() => onTurn(1)} /></Row>
      <Card style={{ paddingHorizontal: 8, paddingVertical: 12 }}>
        <Row gap={0} style={{ marginBottom: 6 }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Muted size={13}>{d}</Muted></View>)}</Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {Array.from({ length: month.weekday - 1 }, (_, i) => <View key={`b${i}`} style={{ width: `${100 / 7}%` }} />)}
          {Array.from({ length: month.daysInMonth ?? 30 }, (_, i) => month.plus({ days: i })).map(d => {
            const past = d < now.startOf('day'), on = d.hasSame(day, 'day'), n = busy(d)
            return (
              <Pressable key={d.toISODate()} disabled={past} onPress={() => onDay(d)} accessibilityRole="button" accessibilityLabel={`${d.toFormat('cccc, LLLL d')}${n ? `, ${n} booked` : ''}`} accessibilityState={{ selected: on, disabled: past }}
                style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 40, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : 'transparent' }}>
                  <T size={15.5} w={on ? 700 : 500} color={on ? C.white : past ? '#A39B93' : C.ink} lines={1}>{d.day}</T>
                  <View style={{ width: Math.min(n * 6, 18), height: 3, borderRadius: 2, backgroundColor: on ? C.coral : C.gold }} />
                </View>
              </Pressable>
            )
          })}
        </View>
      </Card>
    </>
  )
}
