import { DateTime } from 'luxon'
import { Pressable, View } from 'react-native'
import { openAppointment } from '@/components/appointments'
import { Icon, type IconName } from '@/components/Icon'
import { Card, Grow, Line, Muted, Num, Problem, Row, Screen, Section, T, Tan, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import { at, money } from '@/lib/format'
import { useAccount } from '@/lib/session'
import { C } from '@/lib/theme'
import type { Earnings as Data } from '@/lib/types'

const PAYOUT = { paid: '', pending: 'On the way', in_transit: 'On the way', canceled: 'Cancelled', failed: 'Didn’t go through' } as const

export default function Earnings() {
  const { business: { timezone: tz } } = useAccount()
  const { data: e, error, refreshing, refresh } = useLoad<Data>('/earnings')
  const day = (iso: string) => DateTime.fromISO(iso)
  return (
    <Screen title="Earnings" refreshing={refreshing} onRefresh={refresh}>
      {!e ? <Waiting error={error} retry={refresh} /> : (
        <>
          <Problem message={error?.message} />
          <Tan>
            <T size={14} w={600} color="#5E4A2C">Ready to pay out</T><Num size={38} style={{ marginTop: 6 }}>{money(e.availableCents, true)}</Num>
            <T size={14.5} style={{ marginTop: 6 }}>{e.nextPayout ? `${money(e.nextPayout.cents, true)} reaches your bank ${day(e.nextPayout.date).toFormat('cccc, LLLL d')}` : e.availableCents < 0 ? 'Refunds came to more than your balance. New payments will cover it.' : 'No payouts are on their way right now.'}</T>
          </Tan>
          <Row gap={8} style={{ alignItems: 'stretch' }}>
            <Stat icon="clock" label="Still clearing" value={money(e.pendingCents, true)} /><Stat icon="dollar" label="This month" value={`${money(e.monthCents, true)}${e.monthIsMore ? '+' : ''}`} />
          </Row>
          <Muted size={13.5}>Online payments only. “This month” is what clients paid, before processing fees.</Muted>
          <Section icon="card" title="Recent payments">
            {e.payments.length === 0 && <Muted>Payments clients make online show up here.</Muted>}
            {e.payments.map((p, i) => {
              const sub = [at(p.at, tz).toFormat('LLL d'), p.what, p.refundedCents ? (p.refundedCents >= p.cents ? 'Refunded' : `${money(p.refundedCents)} refunded`) : ''].filter(Boolean).join(', ')
              return <View key={p.id}>{i > 0 && <Line />}<Money title={p.name} sub={sub} cents={p.cents} onPress={p.appointmentId ? () => openAppointment(p.appointmentId!) : undefined} /></View>
            })}
          </Section>
          <Section icon="out" title="Payouts">
            {e.payouts.length === 0 && <Muted>Money sent to your bank shows up here.</Muted>}
            {e.payouts.map((p, i) => <View key={p.id}>{i > 0 && <Line />}<Money title={day(p.date).toFormat('LLL d')} sub={[p.last4 ? `To bank ending ${p.last4}` : 'To your bank', PAYOUT[p.status]].filter(Boolean).join(', ')} cents={p.cents} /></View>)}
          </Section>
        </>
      )}
    </Screen>
  )
}

const Stat = ({ icon, label, value }: { icon: IconName; label: string; value: string }) => (
  <Card style={{ flex: 1 }}><Row gap={7}><Icon name={icon} size={17} color={C.goldText} /><Muted size={13.5}>{label}</Muted></Row><Num size={22} style={{ marginTop: 8 }}>{value}</Num></Card>
)

const Money = ({ title, sub, cents, onPress }: { title: string; sub: string; cents: number; onPress?: () => void }) => (
  <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${title}, ${sub}, ${money(cents, true)}`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
    <Grow><T size={15.5} w={600}>{title}</T><Muted size={13.5}>{sub}</Muted></Grow><Num size={15.5}>{money(cents, true)}</Num>
  </Pressable>
)
