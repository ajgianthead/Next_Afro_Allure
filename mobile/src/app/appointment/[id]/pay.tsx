import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { Icon } from '@/components/Icon'
import { Button, Card, goBack, Muted, Num, Problem, Row, Screen, Sheet, T, Title, Waiting } from '@/components/ui'
import { useLoad, useSend } from '@/lib/data'
import { fullName, money } from '@/lib/format'
import { C } from '@/lib/theme'
import type { AppointmentDetail, PaymentQr } from '@/lib/types'

export default function Pay() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const appt = useLoad<AppointmentDetail>(`/appointments/${id}`)
  const a = appt.data
  const showQr = !!a?.actions.includes('payment-qr')
  const qr = useLoad<PaymentQr>(showQr ? `/appointments/${id}/payment-qr` : null)
  const { send, busy, error } = useSend()
  const [sent, setSent] = useState(false)
  const [cash, setCash] = useState(false)
  const paid = !!a?.paid || !!qr.data?.paid

  // Watches for the payment while the code is on screen.
  const { reload } = qr
  useFocusEffect(useCallback(() => {
    if (!showQr || paid) return
    const timer = setInterval(() => void reload(), 4000)
    return () => clearInterval(timer)
  }, [showQr, paid, reload]))

  if (!a) return <Screen title="Get paid"><Waiting error={appt.error} retry={appt.refresh} /></Screen>
  const name = a.client.firstName || 'Your client'

  if (paid) {
    return (
      <Screen title="Get paid" footer={<Button label="Done" onPress={() => router.dismissTo('/')} style={{ flex: 1 }} />}>
        <View accessibilityLiveRegion="polite" style={{ paddingTop: 40, gap: 14 }}>
          <View style={{ width: 88, height: 88, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={46} color={C.coral} width={2.2} /></View>
          <Title size={37} style={{ marginTop: 14 }}>Paid in full.</Title><T size={17}>{`${fullName(a.client)}, ${a.service}`}</T>
        </View>
      </Screen>
    )
  }

  const sendLink = async () => { setSent(false); const next = await send<AppointmentDetail>(`/appointments/${id}/payment-link`); if (next) { appt.set(next); setSent(true) } }
  const markCash = async () => { const next = await send<AppointmentDetail>(`/appointments/${id}/complete`); if (next) { setCash(false); appt.set(next) } }
  const amount = money(a.balanceCents, true)

  return (
    <Screen title="Get paid">
      <View style={{ alignItems: 'center', paddingTop: 6, paddingBottom: 4 }}><Muted size={14.5}>{`${name} owes`}</Muted><Num size={46} style={{ marginTop: 4 }}>{amount}</Num></View>
      {!cash && <Problem message={error} />}
      {showQr && (
        <Card style={{ alignItems: 'center', paddingTop: 22, paddingBottom: 18, gap: 16 }}>
          {qr.data && !qr.data.paid ? (
            <>
              <View accessible accessibilityRole="image" accessibilityLabel="Payment code for your client to scan"><QRCode value={qr.data.url} size={210} color={C.ink} backgroundColor={C.white} /></View>
              <View style={{ alignItems: 'center' }}><T size={16} w={600}>Scan to pay</T><Muted style={{ marginTop: 2 }}>{`${name} points their camera here`}</Muted></View>
            </>
          ) : <Waiting error={qr.error} retry={qr.refresh} />}
        </Card>
      )}
      <Row gap={8}>
        {a.actions.includes('payment-link') && <Button kind="line" icon="mail" label={sent ? 'Link sent' : 'Send the link'} busy={busy?.endsWith('payment-link')} disabled={sent} onPress={sendLink} style={{ flex: 1, minHeight: 56 }} />}
        {a.actions.includes('complete') && <Button kind="line" icon="dollar" label="Paid in cash" onPress={() => setCash(true)} style={{ flex: 1, minHeight: 56 }} />}
      </Row>
      {sent && <Muted live style={{ textAlign: 'center' }}>{`We’ve emailed ${name} a link to pay.`}</Muted>}
      {showQr && <Muted style={{ textAlign: 'center' }}>This screen updates when the payment goes through.</Muted>}
      {!a.actions.some(x => x === 'payment-qr' || x === 'payment-link' || x === 'complete') && <Card><T>There’s nothing to collect for this appointment right now.</T><Button label="Go back" kind="line" onPress={goBack} style={{ marginTop: 14 }} /></Card>}
      <Sheet open={cash} onClose={() => setCash(false)} title={`Did ${name} pay ${amount} in cash?`}>
        <Muted size={15.5}>This records the payment and marks the appointment complete.</Muted>
        <Problem message={error} />
        <Button label="Yes, it’s paid" kind="coral" busy={busy?.endsWith('complete')} onPress={markCash} /><Button label="Not yet" kind="ghost" onPress={() => setCash(false)} />
      </Sheet>
    </Screen>
  )
}
