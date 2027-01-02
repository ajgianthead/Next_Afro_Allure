import { router } from 'expo-router'
import { Image, Pressable, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { Card, Grow, Line, Muted, Num, Problem, Screen, Sub, T, Title, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import { duration, money, priceFrom } from '@/lib/format'
import { C } from '@/lib/theme'
import type { Service } from '@/lib/types'

export default function Services() {
  const { data, error, refreshing, refresh } = useLoad<Service[]>('/services')
  const names = [...new Set((data ?? []).map(s => s.category))].sort((a, b) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)))
  return (
    <Screen title="Services" refreshing={refreshing} onRefresh={refresh}>
      {!data ? <Waiting error={error} retry={refresh} /> : (
        <>
          <Problem message={error?.message} />
          <Title size={26}>{data.length === 1 ? '1 service' : `${data.length} services`}</Title>
          {names.map(name => (
            <View key={name ?? ''} style={{ gap: 8 }}>
              {names.length > 1 && <Sub>{name ?? 'Other services'}</Sub>}
              <Card style={{ paddingVertical: 3 }}>
                {data.filter(s => s.category === name).map((s, i) => <View key={s.id}>{i > 0 && <Line />}<ServiceRow s={s} /></View>)}
              </Card>
            </View>
          ))}
          <Muted style={{ textAlign: 'center' }}>Add new services and options on the website.</Muted>
        </>
      )}
    </Screen>
  )
}

function ServiceRow({ s }: { s: Service }) {
  const from = priceFrom(s), price = `${s.styleOptions ? 'From ' : ''}${money(from)}`
  return (
    <Pressable onPress={() => router.push(`/service/${s.id}`)} accessibilityRole="button" accessibilityLabel={`${s.name}, ${duration(s.minutes)}, ${price}`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
      {s.photoUrl ? <Image source={{ uri: s.photoUrl }} accessibilityIgnoresInvertColors style={{ width: 60, height: 60, borderRadius: 8, backgroundColor: C.tint }} />
        : <View style={{ width: 60, height: 60, borderRadius: 8, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name="scissors" color={C.goldText} /></View>}
      <Grow><T size={15.5} w={600} lines={2}>{s.name}</T><Muted size={13.5}>{duration(s.minutes)}</Muted></Grow><Num size={15.5}>{price}</Num>
    </Pressable>
  )
}
