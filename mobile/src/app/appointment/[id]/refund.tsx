import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Button, Card, Field, Muted, Pair, Problem, Screen, Section, Segments, T, Title, Waiting } from '@/components/ui'
import { remember, useLoad, useSend } from '@/lib/data'
import { fullName, money } from '@/lib/format'
import type { AppointmentDetail, RefundSummary } from '@/lib/types'

const cents = (typed: string) => (/^\d+(\.\d{1,2})?$/.test(typed.trim()) ? Math.round(Number(typed) * 100) : NaN)

export default function Refund() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const appt = useLoad<AppointmentDetail>(`/appointments/${id}`), sum = useLoad<RefundSummary>(`/appointments/${id}/refund`)
  const { send, busy, error } = useSend()
  const [part, setPart] = useState<'all' | 'part'>('all')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const a = appt.data, r = sum.data
  if (!a || !r) return <Screen title="Refund"><Waiting error={appt.error ?? sum.error} retry={() => { void appt.refresh(); void sum.refresh() }} /></Screen>

  const value = part === 'all' ? r.totalRefundable : cents(amount)
  const tooMuch = value > r.totalRefundable, ok = value > 0 && !tooMuch && !r.disputed
  const name = a.client.firstName || 'Your client'
  const refund = async () => {
    const next = await send<AppointmentDetail>(`/appointments/${id}/refund`, { scope: part === 'all' ? 'FULL' : 'CUSTOM', amountCents: part === 'all' ? undefined : value, reason: 'requested_by_customer', note: note.trim() || undefined })
    if (next) { remember(`/appointments/${id}`, next); router.back() }
  }
  return (
    <Screen title="Refund" footer={r.totalRefundable > 0 ? <Button label={ok ? `Refund ${money(value, true)}` : 'Refund'} disabled={!ok} busy={!!busy} onPress={refund} style={{ flex: 1 }} /> : undefined}>
      <Title size={29}>{`Refund ${fullName(a.client)}`}</Title>
      <Problem message={error} />
      {r.disputed && <Problem message="This payment is being disputed with the bank, so it can’t be refunded here." />}
      {r.totalRefundable === 0 ? <Card><T>There’s nothing left to refund. Cash can’t be refunded here.</T></Card> : (
        <>
          {r.policy && <Section icon="doc" title="Your refund policy">{r.policy.lines.map((l, i) => <Muted key={i} size={14.5}>{l}</Muted>)}{r.policy.suggestedCents !== null && <T size={14.5} w={600} style={{ marginTop: 8 }}>{`${r.policy.basis} ${money(r.policy.suggestedCents, true)}`}</T>}</Section>}
          <Segments value={part} onChange={setPart} options={[{ value: 'all', label: 'Full' }, { value: 'part', label: 'Part' }]} />
          {part === 'part' && <Field label="Amount to refund ($)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="25.00" />}
          {tooMuch && <Problem message={`The most you can refund is ${money(r.totalRefundable, true)}.`} />}
          <Field label="Note for your records (optional)" value={note} onChangeText={setNote} multiline maxLength={500} />
          {ok && <Card style={{ paddingVertical: 8 }}><Pair label={`${name} gets back`} value={money(value, true)} /><Pair label="You keep" value={money(r.totalRefundable - value, true)} /></Card>}
          <Muted size={14.5}>Refunds go back to the card they used and usually take 5 to 10 business days. Processing fees may not be returned.</Muted>
        </>
      )}
    </Screen>
  )
}
