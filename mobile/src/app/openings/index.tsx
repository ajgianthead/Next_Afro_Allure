import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { Button, Card, Chip, Grow, Line, Muted, Row, Screen, Segments, Sheet, Sub, T, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import type { Shape } from '@/lib/openings'
import { C } from '@/lib/theme'
import type { Service } from '@/lib/types'

const DATES = [{ value: 'week', label: 'This week' }, { value: '7days', label: 'Next 7 days' }, { value: 'month', label: 'This month' }]
const TIMES = [{ value: 'windows', label: 'Open windows', sub: '10 AM to 2 PM' }, { value: 'every', label: 'Every start time', sub: '10 AM, 10:30 AM, 11 AM, 11:30 AM…' }]

export default function ShareOpenings() {
  const { data: services, error, refresh } = useLoad<Service[]>('/services')
  const [ids, setIds] = useState<string[]>([])
  const [range, setRange] = useState('7days')
  const [times, setTimes] = useState('windows')
  const [shape, setShape] = useState<Shape>('story')
  const [choosing, setChoosing] = useState(false)
  const flip = (id: string) => setIds(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id]))

  if (!services) return <Screen title="Share openings"><Waiting error={error} retry={refresh} /></Screen>
  if (!services.length) return <Screen title="Share openings"><Muted size={15.5}>Add a service on the website first. Then you can share the times it’s open.</Muted></Screen>
  return (
    <Screen title="Share openings" footer={<Button label="Preview" kind="coral" onPress={() => router.push({ pathname: '/openings/preview', params: { range, times, shape, services: ids.join(',') } })} style={{ flex: 1 }} />}>
      <Sub>Services</Sub>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label={services.length === 1 ? services[0].name : `All ${services.length} services`} on={!ids.length} onPress={() => setIds([])} />
        {services.length > 1 && <Chip label={ids.length ? `${ids.length} chosen` : 'Choose services'} on={ids.length > 0} onPress={() => setChoosing(true)} />}
      </View>
      <Sub>Dates</Sub>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{DATES.map(d => <Chip key={d.value} label={d.label} on={range === d.value} onPress={() => setRange(d.value)} />)}</View>
      <Sub>How to show your times</Sub>
      {TIMES.map(t => {
        const on = times === t.value
        return (
          <Pressable key={t.value} onPress={() => setTimes(t.value)} accessibilityRole="radio" accessibilityLabel={`${t.label}, ${t.sub}`} accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? C.ink : C.sand, backgroundColor: C.white, padding: on ? 13 : 14 }}>
            <Grow><T size={15.5} w={600}>{t.label}</T><Muted>{t.sub}</Muted></Grow>
            <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 8 : 2, borderColor: on ? C.ink : '#8C847B', backgroundColor: C.white }} />
          </Pressable>
        )
      })}
      <Sub>Size</Sub>
      <Segments value={shape} onChange={setShape} options={[{ value: 'story', label: 'Story' }, { value: 'post', label: 'Post' }, { value: 'square', label: 'Square' }]} />
      <Muted size={14.5}>Long lists are split into several pictures so they stay easy to read.</Muted>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Choose services">
        <Card style={{ paddingVertical: 3 }}>
          {services.map((s, i) => {
            const on = ids.includes(s.id)
            return (
              <View key={s.id}>{i > 0 && <Line />}
                <Pressable onPress={() => flip(s.id)} accessibilityRole="checkbox" accessibilityLabel={s.name} accessibilityState={{ checked: on }} style={{ minHeight: 52, justifyContent: 'center' }}>
                  <Row><Grow><T size={15.5} w={600}>{s.name}</T></Grow><View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: on ? 0 : 2, borderColor: '#8C847B', backgroundColor: on ? C.ink : C.white, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={16} color={C.white} width={2.6} />}</View></Row>
                </Pressable></View>
            )
          })}
        </Card>
        <Button label="Done" onPress={() => setChoosing(false)} />
      </Sheet>
    </Screen>
  )
}
