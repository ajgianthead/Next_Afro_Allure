import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Image } from 'react-native'
import { LengthPicker } from '@/components/TimePicker'
import { Button, Card, Field, goBack, Muted, Pair, Problem, Screen, Waiting } from '@/components/ui'
import { remember, useLoad, useSend } from '@/lib/data'
import { money, priceFrom, toCents } from '@/lib/format'
import { C } from '@/lib/theme'
import type { Service } from '@/lib/types'

export default function EditService() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, refresh } = useLoad<Service[]>('/services')
  const s = data?.find(x => x.id === id)
  if (!data || !s) return <Screen title="Edit service">{data ? <Muted>This service was removed.</Muted> : <Waiting error={error} retry={refresh} />}</Screen>
  return <Edit s={s} saved={next => remember('/services', data.map(x => (x.id === next.id ? next : x)))} />
}

function Edit({ s, saved }: { s: Service; saved: (s: Service) => void }) {
  const [name, setName] = useState(s.name)
  const [price, setPrice] = useState((s.priceCents / 100).toFixed(s.priceCents % 100 ? 2 : 0))
  const [minutes, setMinutes] = useState(s.minutes)
  const [description, setDescription] = useState(s.description)
  const { send, busy, error } = useSend()
  const cents = toCents(price)
  const save = async () => {
    const next = await send<Service>(`/services/${s.id}`, { name, description, minutes, ...(s.styleOptions ? {} : { priceCents: cents }) })
    if (next) { saved(next); goBack() }
  }
  return (
    <Screen title="Edit service" footer={<Button label="Save changes" kind="coral" disabled={!name.trim() || (!s.styleOptions && cents === null)} busy={!!busy} onPress={save} style={{ flex: 1 }} />}>
      {!!s.photoUrl && <Image source={{ uri: s.photoUrl }} accessibilityIgnoresInvertColors style={{ width: '100%', height: 160, borderRadius: 12, backgroundColor: C.tint }} />}
      <Problem message={error} />
      <Field label="Name" value={name} onChangeText={setName} maxLength={120} />
      {s.styleOptions ? <Card><Pair label="Price" value={`From ${money(priceFrom(s))}`} /><Muted>The price depends on the style chosen. Change style prices on the website.</Muted></Card>
        : <Field label="Price ($)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />}
      <Card style={{ paddingVertical: 6 }}><LengthPicker label={s.styleOptions ? 'Shortest length' : 'Length'} minutes={minutes} onChange={setMinutes} /></Card>
      <Field label="Description" value={description} onChangeText={setDescription} multiline maxLength={5000} style={{ height: 150 }} />
      <Muted size={14.5}>New prices apply to new bookings only.</Muted>
    </Screen>
  )
}
