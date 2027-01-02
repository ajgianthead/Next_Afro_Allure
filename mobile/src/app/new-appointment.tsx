import type { DateTime } from 'luxon'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { ClientRow, matches, SearchBox } from '@/components/clients'
import { LengthPicker, TimePicker } from '@/components/TimePicker'
import { Button, Card, Chip, Field, Grow, Line, LinkButton, Muted, Pair, Problem, Row, Screen, Section, Sheet, Sub, T, Toggle, Waiting } from '@/components/ui'
import { remember, useLoad, useSend } from '@/lib/data'
import { clock, duration, money, quote, styleCell } from '@/lib/format'
import { useAccount } from '@/lib/session'
import type { AppointmentDetail, Client, Service } from '@/lib/types'

const NOBODY = { firstName: '', lastName: '', email: '', phone: '' }

export default function NewAppointment() {
  const params = useLocalSearchParams<{ client?: string }>()
  const { business: { timezone: tz }, features } = useAccount()
  const services = useLoad<Service[]>('/services'), clients = useLoad<Client[]>('/clients')
  const { send, busy, error } = useSend()

  const [who, setWho] = useState(NOBODY)
  const [typing, setTyping] = useState(false)
  const [choosing, setChoosing] = useState<'client' | 'service' | null>(null)
  const [search, setSearch] = useState('')
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [style, setStyle] = useState<{ sizeId: string | null; lengthId: string | null; addHair: boolean }>({ sizeId: null, lengthId: null, addHair: false })
  const [addonIds, setAddonIds] = useState<string[]>([])
  const [length, setLength] = useState<number | null>(null)
  const [start, setStart] = useState<DateTime | null>(null)
  const [askClient, setAskClient] = useState(true)
  const [deposit, setDeposit] = useState(false)
  const [madeId, setMadeId] = useState<string | null>(null)

  const pickClient = (c: Client) => {
    const next = { firstName: c.firstName, lastName: c.lastName, email: c.email ?? '', phone: c.phone ?? '' }
    setWho(next)
    // Booking needs all four, so open the boxes when something's missing.
    setTyping(Object.values(next).some(v => !v.trim()))
    setChoosing(null)
  }
  // Opened from a client's page: start with them.
  const wanted = clients.data?.find(c => c.id === params.client)
  const [started, setStarted] = useState(false)
  useEffect(() => { if (wanted && !started) { setStarted(true); pickClient(wanted) } }, [wanted, started])

  const service = services.data?.find(s => s.id === serviceId)
  const price = service ? quote(service, style, addonIds) : null
  const minutes = length ?? Math.max(15, price?.minutes ?? service?.minutes ?? 60)
  const complete = Object.values(who).every(v => v.trim())
  const missing = !complete ? 'Add the client’s name, email and phone.' : !service ? 'Choose a service.' : !price ? 'Choose the style options.' : !start ? 'Pick a time.' : null

  const pickService = (s: Service) => { setServiceId(s.id); setStyle({ sizeId: null, lengthId: null, addHair: false }); setAddonIds([]); setLength(null); setChoosing(null) }
  // A different style takes a different time, so go back to its own length.
  const pickStyle = (next: Partial<typeof style>) => { setStyle(x => ({ ...x, ...next })); setLength(null) }

  const book = async () => {
    if (!service || !start || missing) return
    let id = madeId
    if (!id) {
      const made = await send<AppointmentDetail>('/appointments', {
        serviceId: service.id, start: start.toUTC().toISO(), end: start.plus({ minutes }).toUTC().toISO(), client: who,
        deposit, addonIds, styleSelection: service.styleOptions ? style : null,
      })
      if (!made) return
      remember(`/appointments/${made.id}`, made)
      id = made.id
    }
    if (!askClient && !deposit) {
      // Booked already: if only this part fails, trying again mustn't book a second one.
      setMadeId(id)
      const confirmed = await send<AppointmentDetail>(`/appointments/${id}/confirm`)
      if (!confirmed) return
      remember(`/appointments/${id}`, confirmed)
    }
    router.replace(`/appointment/${id}`)
  }

  const found = (clients.data ?? []).filter(c => matches(c, search)).slice(0, 40)
  const o = service?.styleOptions

  return (
    <Screen title="New appointment" footer={madeId
      ? <><Button label="See it" kind="line" onPress={() => router.replace(`/appointment/${madeId}`)} style={{ flex: 1 }} /><Button label="Try again" kind="coral" busy={!!busy} onPress={book} style={{ flex: 1 }} /></>
      : <Button label="Book appointment" kind="coral" disabled={!!missing} busy={!!busy} onPress={book} style={{ flex: 1 }} />}>
      {madeId && !!error && <Problem message="It’s booked, but not confirmed yet." />}
      <Problem message={error} />

      <Section icon="users" title="Client" action={<LinkButton label={complete ? 'Change' : 'Choose'} icon="search" onPress={() => setChoosing('client')} />}>
        {complete && !typing ? <><T size={15.5} w={600}>{`${who.firstName} ${who.lastName}`}</T><Muted size={13.5}>{`${who.phone}\n${who.email}`}</Muted></>
          : typing ? (
            <View style={{ gap: 12 }}>
              <Row><Grow><Field label="First name" value={who.firstName} onChangeText={v => setWho(w => ({ ...w, firstName: v }))} autoCapitalize="words" /></Grow><Grow><Field label="Last name" value={who.lastName} onChangeText={v => setWho(w => ({ ...w, lastName: v }))} autoCapitalize="words" /></Grow></Row>
              <Field label="Email" value={who.email} onChangeText={v => setWho(w => ({ ...w, email: v }))} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
              <Field label="Phone" value={who.phone} onChangeText={v => setWho(w => ({ ...w, phone: v }))} keyboardType="phone-pad" />
            </View>
          ) : <Row gap={8}><Button label="Choose a client" kind="line" onPress={() => setChoosing('client')} style={{ flex: 1 }} /><Button label="Someone new" kind="line" onPress={() => setTyping(true)} style={{ flex: 1 }} /></Row>}
      </Section>

      <Section icon="scissors" title="Service" action={service ? <LinkButton label="Change" onPress={() => setChoosing('service')} /> : undefined}>
        {!service ? <Button label="Choose a service" kind="line" onPress={() => setChoosing('service')} /> : (
          <View style={{ gap: 12 }}>
            <View><T size={15.5} w={600}>{service.name}</T><Muted size={13.5}>{price ? `${duration(price.minutes)}, ${money(price.cents)}` : 'Choose the options below'}</Muted></View>
            {o && o.sizes.length > 0 && <Options title={o.labels?.size ?? 'Size'} options={o.sizes} value={style.sizeId} onPick={id => pickStyle({ sizeId: id })} />}
            {o && o.lengths.length > 0 && <Options title={o.labels?.length ?? 'Length'} options={o.lengths} value={style.lengthId} onPick={id => pickStyle({ lengthId: id })} />}
            {o && !price && (!o.sizes.length || style.sizeId) && (!o.lengths.length || style.lengthId) && !styleCell(o, style.sizeId, style.lengthId) && <Muted>You don’t offer that combination. Choose another.</Muted>}
            {o?.hair.mode === 'optional' && <Toggle label={`You supply ${(o.labels?.supplies ?? 'hair').toLowerCase()}`} sub={`Adds ${money(o.hair.price)}`} on={style.addHair} onChange={v => pickStyle({ addHair: v })} />}
            {service.addons.map(x => <Toggle key={x.id} label={x.name} sub={money(x.priceCents)} on={addonIds.includes(x.id)} onChange={on => setAddonIds(ids => (on ? [...ids, x.id] : ids.filter(i => i !== x.id)))} />)}
            <Line /><LengthPicker minutes={minutes} onChange={setLength} />
          </View>
        )}
      </Section>

      <TimePicker tz={tz} minutes={minutes} value={start} onChange={setStart} />

      <Card style={{ paddingVertical: 8 }}>
        {features.deposits && <><Toggle label="Ask for a deposit" sub="They have 24 hours to pay it" on={deposit} onChange={setDeposit} /><Line /></>}
        {!deposit && <Toggle label="Ask the client to confirm" sub={askClient ? `We’ll email ${who.firstName.trim() || 'them'} a link` : 'It’s confirmed right away'} on={askClient} onChange={setAskClient} />}
      </Card>
      {missing ? <Muted style={{ textAlign: 'center' }}>{missing}</Muted> : (
        <Card style={{ paddingVertical: 6 }}><Pair label={start!.toFormat('ccc, LLL d')} value={`${clock(start!)} to ${clock(start!.plus({ minutes }))}`} /><Pair label="Price" value={money(price!.cents, true)} /></Card>
      )}

      <Sheet open={choosing === 'client'} onClose={() => setChoosing(null)} title="Choose a client">
        <SearchBox value={search} onChange={setSearch} />
        <Button label="Someone new" icon="plus" kind="line" onPress={() => { setWho(NOBODY); setTyping(true); setChoosing(null) }} />
        {!clients.data ? <Waiting error={clients.error} retry={clients.refresh} /> : found.length === 0 ? <Muted>No clients match.</Muted>
          : <Card style={{ paddingVertical: 2 }}>{found.map((c, i) => <View key={c.id}>{i > 0 && <Line inset={57} />}<Pressable onPress={() => pickClient(c)} accessibilityRole="button"><ClientRow c={c} /></Pressable></View>)}</Card>}
      </Sheet>
      <Sheet open={choosing === 'service'} onClose={() => setChoosing(null)} title="Choose a service">
        {!services.data ? <Waiting error={services.error} retry={services.refresh} /> : services.data.length === 0 ? <Muted size={15}>You don’t have any services yet. Add them on the website first.</Muted>
          : <Card style={{ paddingVertical: 2 }}>{services.data.map((s, i) => (
            <View key={s.id}>{i > 0 && <Line />}<Pressable onPress={() => pickService(s)} accessibilityRole="button" style={{ minHeight: 60, justifyContent: 'center', paddingVertical: 8 }}><T size={15.5} w={600}>{s.name}</T><Muted size={13.5}>{s.styleOptions ? 'Price depends on the style' : `${duration(s.minutes)}, ${money(s.priceCents)}`}</Muted></Pressable></View>
          ))}</Card>}
      </Sheet>
    </Screen>
  )
}

const Options = ({ title, options, value, onPick }: { title: string; options: { id: string; label: string }[]; value: string | null; onPick: (id: string) => void }) => (
  <View style={{ gap: 7 }}><Sub style={{ fontSize: 14 }}>{title}</Sub><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{options.map(x => <Chip key={x.id} label={x.label} on={x.id === value} onPress={() => onPick(x.id)} />)}</View></View>
)
