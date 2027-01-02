import { DateTime } from 'luxon'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { Button, Chip, Grow, Line, LinkButton, Muted, Problem, Row, Screen, Section, Sheet, T, Waiting } from '@/components/ui'
import { useLoad, useSend } from '@/lib/data'
import { dayName } from '@/lib/format'
import { changeText, DAYS, spanText } from '@/lib/hours'
import { useAccount } from '@/lib/session'
import { C } from '@/lib/theme'
import type { Hours } from '@/lib/types'

export default function Availability() {
  const { business: { timezone: tz } } = useAccount()
  const { data, error, refreshing, refresh, set } = useLoad<Hours[]>('/hours')
  const { send, busy, error: problem, clearError } = useSend()
  const [picked, setPicked] = useState<string | null>(null)
  const [clearing, setClearing] = useState<string | null>(null)
  const h = data?.find(x => x.id === picked) ?? data?.[0]
  const nameOf = (date: string) => dayName(DateTime.fromISO(date, { zone: tz }))

  const clear = async () => {
    const next = await send<Hours[]>('/hours/clear', { date: clearing })
    if (next) { set(next); setClearing(null) }
  }

  return (
    <Screen title="Availability" refreshing={refreshing} onRefresh={refresh}>
      {!data ? <Waiting error={error} retry={refresh} /> : !h ? <Muted>Set up your first schedule on the website. After that you can change it here.</Muted> : (
        <>
          <Problem message={error?.message} />
          {data.length > 1 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{data.map(x => <Chip key={x.id} label={x.name} on={x.id === h.id} onPress={() => setPicked(x.id)} />)}</View>}
          <Muted size={14.5}>Tap a day to change its hours or breaks.</Muted>
          <View style={{ gap: 6 }}>
            {h.week.map((d, i) => {
              const words = d.working && d.hours.length ? d.hours.map(spanText).join('\n') : 'Day off'
              return (
                <Pressable key={DAYS[i]} onPress={() => router.push({ pathname: '/availability/[day]', params: { day: i, schedule: h.id } })} accessibilityRole="button" accessibilityLabel={`${DAYS[i]}, ${words}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.sand, backgroundColor: d.working ? C.white : 'transparent', opacity: pressed ? 0.7 : 1 })}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: d.working ? 6 : 2, borderColor: d.working ? C.coral : '#B9AD9A', backgroundColor: C.white }} />
                  <Grow><T size={15.5} w={600} color={d.working ? C.ink : C.warm}>{DAYS[i]}</T></Grow>
                  <T size={14} color={d.working ? C.ink : C.warm} style={{ textAlign: 'right' }}>{words}</T><Icon name="right" size={16} color={C.warm} />
                </Pressable>
              )
            })}
          </View>
          {h.dates.length > 0 && (
            <Section icon="cal" title="Changed dates">
              {h.dates.map((x, i) => (
                <View key={x.date}>{i > 0 && <Line />}
                  <Row style={{ paddingVertical: 8 }}><Grow><T size={15.5} w={600}>{nameOf(x.date)}</T><Muted>{changeText(h, x)}</Muted></Grow><LinkButton label="Undo" onPress={() => { clearError(); setClearing(x.date) }} /></Row>
                </View>
              ))}
            </Section>
          )}
          <Button label="Block time or take a day off" icon="plus" kind="line" onPress={() => router.push('/block-time')} />
        </>
      )}
      <Sheet open={!!clearing} onClose={() => setClearing(null)} title="Back to your usual hours?">
        <Muted size={15.5}>{clearing && `Clients will be able to book ${nameOf(clearing)} at your usual times again.`}</Muted>
        <Problem message={problem} />
        <Button label="Use my usual hours" busy={!!busy} onPress={clear} />
        <Button label="Keep the change" kind="line" onPress={() => setClearing(null)} />
      </Sheet>
    </Screen>
  )
}
