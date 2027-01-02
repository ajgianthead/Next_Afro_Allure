import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { call, text } from '@/components/appointments'
import { Button, Card, Field, Line, LinkButton, Muted, Num, Pair, Pill, Problem, Row, Screen, Section, Segments, Sheet, T, Tan, Title, Waiting } from '@/components/ui'
import { OfflineNote } from '@/components/Offline'
import { useLoad, useSend } from '@/lib/data'
import { savedAppointment } from '@/lib/saved'
import { at, dayName, fullName, isOff, money, statusPill, timeRange, untilStart } from '@/lib/format'
import { useAccount } from '@/lib/session'
import { C } from '@/lib/theme'
import type { Action, AppointmentDetail } from '@/lib/types'
import { useNow } from '@/lib/useNow'

type Asking = 'decline' | 'cancel' | 'complete' | 'no-show' | 'deposit' | null

export default function AppointmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { business: { timezone: tz } } = useAccount()
  const now = useNow(tz)
  const { data: a, error, refreshing, refresh, set } = useLoad<AppointmentDetail>(`/appointments/${id}`)
  const { send, busy, error: problem, clearError } = useSend()
  const [asking, setAsking] = useState<Asking>(null)
  const [note, setNote] = useState('')
  const [money_, setMoney] = useState<'return' | 'keep'>('return')
  const [deposit, setDeposit] = useState('')
  const [done, setDone] = useState<string | null>(null)

  if (!a) {
    // No connection: what Today and the calendar know about it is still worth showing.
    const saved = error?.code === 'offline' ? savedAppointment(id) : undefined
    return (
      <Screen refreshing={refreshing} onRefresh={refresh}>
        {saved ? (
          <>
            <Tan><Title size={27}>{fullName(saved.client)}</Title><T style={{ marginTop: 5 }}>{`${saved.service}, ${dayName(at(saved.start, tz))}`}</T><T>{timeRange(saved, tz)}</T></Tan>
            <Card><Pair label="Still to pay" value={money(saved.balanceCents)} /></Card>
            <OfflineNote /><Button label="Try again" kind="line" busy={refreshing} onPress={refresh} />
          </>
        ) : <Waiting error={error} retry={refresh} />}
      </Screen>
    )
  }

  const can = (x: Action) => a.actions.includes(x)
  const name = a.client.firstName || 'the client', start = at(a.start, tz), pill = statusPill(a)
  const isRequest = !!a.requestExpiresAt
  const ask = (what: Asking) => { clearError(); setDone(null); setNote(''); setMoney('return'); setAsking(what) }
  const act = async (action: Action, said: string, body: unknown = {}) => {
    setDone(null)
    const next = await send<AppointmentDetail>(`/appointments/${id}/${action}`, body)
    if (!next) return
    set(next)
    setAsking(null)
    setDone(said)
  }
  const depositCents = Math.round(Number(deposit.replace(/[$,\s]/g, '')) * 100)
  const sending = (x: Action) => busy === `/appointments/${id}/${x}`
  const canPay = can('payment-qr') || can('payment-link')

  const footer = isRequest && can('accept') ? (
    <>
      <Button label="Decline" kind="line" disabled={!!busy} onPress={() => ask('decline')} style={{ flex: 1 }} />
      <Button label="Accept" kind="coral" busy={sending('accept')} disabled={!!busy} onPress={() => act('accept', `${a.client.firstName || 'Your client'} is booked. We’ve emailed the details.`)} style={{ flex: 1.5 }} />
    </>
  ) : can('confirm') ? <Button label="Confirm appointment" kind="coral" busy={sending('confirm')} onPress={() => act('confirm', 'Confirmed.')} style={{ flex: 1 }} />
    : can('send-confirmation') ? <Button label="Send the deposit link again" kind="coral" busy={sending('send-confirmation')} onPress={() => act('send-confirmation', `We’ve emailed ${name} the link.`)} style={{ flex: 1 }} />
      : can('complete') || canPay ? (
        <>
          {can('complete') && <Button label="Mark complete" kind={canPay ? 'line' : 'coral'} onPress={() => ask('complete')} style={{ flex: 1 }} />}
          {canPay && <Button label="Get paid" kind="coral" onPress={() => router.push(`/appointment/${id}/pay`)} style={{ flex: 1 }} />}
        </>
      ) : undefined

  return (
    <Screen title={isRequest ? 'Booking request' : undefined} refreshing={refreshing} onRefresh={refresh} footer={footer}>
      {done && <View accessibilityLiveRegion="polite" style={{ borderRadius: 10, backgroundColor: '#DDF0E3', padding: 12 }}><T size={14.5} w={600} color={C.green}>{done}</T></View>}
      {!asking && <Problem message={problem ?? error?.message} />}
      <Tan>
        <Title size={27}>{fullName(a.client)}</Title>
        {!!(a.client.phone || a.client.email) && <T size={14} color="#5E4A2C" style={{ marginTop: 4 }}>{[a.client.phone, a.client.email].filter(Boolean).join('\n')}</T>}
        <Row gap={6} style={{ marginTop: 10 }}><Pill label={pill.label} tone={pill.tone} /></Row>
        {!!a.client.phone && <Row gap={8} style={{ marginTop: 14 }}><Button kind="glass" icon="msg" label="Text" onPress={() => text(a.client.phone)} style={{ flex: 1 }} /><Button kind="glass" icon="phone" label="Call" onPress={() => call(a.client.phone)} style={{ flex: 1 }} /></Row>}
      </Tan>
      <Section icon="clock" title={dayName(start)} action={can('reschedule') ? <LinkButton icon="move" label="Move" onPress={() => router.push(`/appointment/${id}/move`)} /> : undefined}>
        <Num size={19}>{timeRange(a, tz)}</Num>
        {start.hasSame(now, 'day') && at(a.end, tz) > now && (a.status === 'CONFIRMED' || a.status === 'PENDING') && <Muted style={{ marginTop: 3 }}>{start > now ? `Starts ${untilStart(start, now)}` : untilStart(start, now).replace(/^s/, 'S')}</Muted>}
        {a.requestExpiresAt && <Muted style={{ marginTop: 6 }}>{`Answer by ${at(a.requestExpiresAt, tz).toFormat("cccc 'at' h:mm a")}, or the request expires. This time is held until then.`}</Muted>}
      </Section>
      <Section icon="scissors" title="Services">
        <T w={600}>{a.service}</T>
        {!!a.options && <Muted style={{ marginTop: 2 }}>{a.options}</Muted>}
        {a.addons.map((x, i) => <Pair key={i} label={x.name} value={money(x.priceCents, true)} />)}
        <View style={{ height: 8 }} /><Line />
        {a.depositCents > 0 && <Pair label="Deposit" value={`${money(a.depositCents, true)}, ${a.depositPaid ? 'paid' : 'not paid yet'}`} />}
        {can('deposit-paid') && <LinkButton icon="dollar" label="Mark deposit paid" onPress={() => { setDeposit(a.depositCents ? (a.depositCents / 100).toFixed(2) : ''); ask('deposit') }} />}
        {a.paidCents > 0 && <Pair label="Paid" value={money(a.paidCents, true)} />}
        {a.tipCents > 0 && <Pair label="Tip" value={money(a.tipCents, true)} />}
        {a.refundedCents > 0 && <Pair label="Refunded" value={money(a.refundedCents, true)} />}
        {!isOff(a) && <Pair big label={isRequest ? 'Total' : a.balanceCents ? 'Left to pay' : 'Paid in full'} value={money(a.balanceCents, true)} />}
      </Section>
      {(can('refund') || can('cancel') || can('no-show')) && (
        <Row gap={8}>
          {can('refund') && <Button kind="line" icon="refund" label="Refund" onPress={() => router.push(`/appointment/${id}/refund`)} style={{ flex: 1 }} />}
          {can('no-show') && <Button kind="line" label="No-show" onPress={() => ask('no-show')} style={{ flex: 1 }} />}
          {can('cancel') && <Button kind="line" icon="x" label="Cancel" hint="Asks you first" onPress={() => ask('cancel')} style={{ flex: 1 }} />}
        </Row>
      )}

      <Sheet open={asking === 'decline'} onClose={() => setAsking(null)} title="Decline this request?">
        <Muted size={15.5}>{`${start.toFormat("cccc 'at' h:mm a")} opens up for other clients.`}</Muted>
        <Field label={`Message to ${name} (optional)`} value={note} onChangeText={setNote} multiline maxLength={500} />
        <Problem message={problem} />
        <Button label={`Decline and email ${name}`} busy={sending('decline')} onPress={() => act('decline', `Declined. We’ve emailed ${name}.`, { message: note.trim() })} />
        <Button label="Keep request" kind="ghost" onPress={() => setAsking(null)} />
      </Sheet>

      <Sheet open={asking === 'cancel'} onClose={() => setAsking(null)} title={`Cancel ${a.client.firstName ? `${a.client.firstName}’s` : 'this'} appointment?`}>
        <Muted size={15.5}>{`${dayName(start)}, ${timeRange(a, tz)}. We’ll email ${name} that it’s cancelled.`}</Muted>
        {can('refund') ? (
          <>
            <Segments value={money_} onChange={setMoney} options={[{ value: 'return', label: 'Refund them' }, { value: 'keep', label: 'Keep the payment' }]} />
            {money_ === 'return' ? <Muted size={15}>Everything they paid online goes back to them.</Muted>
              : <Field label="Why you’re keeping it" value={note} onChangeText={setNote} multiline maxLength={500} />}
          </>
        ) : <Muted size={15}>Nothing was paid online, so there’s no refund to send.</Muted>}
        <Problem message={problem} />
        <Button label="Cancel appointment" kind="red" busy={sending('cancel')} disabled={money_ === 'keep' && note.trim().length < 3} onPress={() => act('cancel', 'Cancelled.', money_ === 'keep' ? { keepPayment: true, reason: note.trim() } : {})} />
        <Button label="Keep appointment" onPress={() => setAsking(null)} />
      </Sheet>

      <Sheet open={asking === 'deposit'} onClose={() => setAsking(null)} title="Mark the deposit as paid?">
        <Muted size={15.5}>{`For cash, Zelle or anything ${name} paid you directly. It comes off what’s left to pay${a.status === 'PENDING' ? ', and the appointment is confirmed' : ''}.`}</Muted>
        <Field label="Amount they paid ($)" value={deposit} onChangeText={setDeposit} keyboardType="decimal-pad" placeholder="50.00" />
        <Problem message={problem} />
        <Button label={depositCents > 0 ? `Save ${money(depositCents, true)} deposit` : 'Save deposit'} kind="coral" busy={sending('deposit-paid')} disabled={!(depositCents > 0)} onPress={() => act('deposit-paid', 'Deposit saved.', { amountCents: depositCents })} />
        <Button label="Not yet" kind="ghost" onPress={() => setAsking(null)} />
      </Sheet>

      <Sheet open={asking === 'complete'} onClose={() => setAsking(null)} title={a.balanceCents ? 'Was this paid in cash?' : 'Mark as complete?'}>
        <Muted size={15.5}>{a.balanceCents ? `This records ${money(a.balanceCents, true)} as paid in cash and marks the appointment complete.${canPay ? ' To take a card, use Get paid instead.' : ''}` : 'This appointment is already paid in full.'}</Muted>
        <Problem message={problem} />
        <Button label={a.balanceCents ? `Yes, ${money(a.balanceCents, true)} paid` : 'Mark complete'} kind="coral" busy={sending('complete')} onPress={() => act('complete', 'Marked complete.')} />
        <Button label="Not yet" kind="ghost" onPress={() => setAsking(null)} />
      </Sheet>

      <Sheet open={asking === 'no-show'} onClose={() => setAsking(null)} title="Mark as a no-show?">
        <Muted size={15.5}>{`This records that ${name} didn’t come.`}</Muted>
        <Problem message={problem} />
        <Button label="Mark no-show" kind="red" busy={sending('no-show')} onPress={() => act('no-show', 'Marked as a no-show.')} />
        <Button label="Go back" kind="ghost" onPress={() => setAsking(null)} />
      </Sheet>
    </Screen>
  )
}
