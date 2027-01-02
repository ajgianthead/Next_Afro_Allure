import * as WebBrowser from 'expo-web-browser'
import { Fragment, useState } from 'react'
import { AlertsCard } from '@/components/AlertsCard'
import { useLock } from '@/components/Lock'
import { Card, Item, Line, Muted, Problem, Screen, Sub, Toggle } from '@/components/ui'
import { useAlerts } from '@/lib/alerts'
import { APP_VERSION, SITE } from '@/lib/config'
import { useAccount } from '@/lib/session'
import type { AlertChoices } from '@/lib/types'

const ALERTS: { key: keyof AlertChoices; label: string; sub?: string }[] = [
  { key: 'bookings', label: 'New bookings and requests' }, { key: 'changes', label: 'Cancellations and changes' },
  { key: 'payments', label: 'Payments' }, { key: 'waitlist', label: 'Waitlist', sub: 'When waiting clients hear about an opening' },
]

export default function Settings() {
  const { email } = useAccount(), alerts = useAlerts(), lock = useLock()
  const [busy, setBusy] = useState(false)
  const open = (path: string) => void WebBrowser.openBrowserAsync(SITE + path)
  return (
    <Screen title="Settings">
      {alerts.state && <Sub>Alerts on this phone</Sub>}
      <AlertsCard />
      <Problem message={alerts.error} />
      {alerts.state === 'on' && alerts.choices && (
        <Card style={{ paddingVertical: 4 }}>{ALERTS.map((a, i) => <Fragment key={a.key}>{i > 0 && <Line />}<Toggle label={a.label} sub={a.sub} on={alerts.choices![a.key]} onChange={v => void alerts.choose({ [a.key]: v })} /></Fragment>)}</Card>
      )}
      <Sub>Privacy</Sub>
      <Card style={{ paddingVertical: 4 }}>
        {lock.name || lock.on ? <Toggle label={`Unlock with ${lock.name ?? 'your phone’s lock'}`} sub="Asks after the app has been closed for a minute" on={lock.on} onChange={async v => { if (busy) return; setBusy(true); await lock.set(v); setBusy(false) }} />
          : <Muted style={{ paddingVertical: 10 }}>To lock the app, first set a passcode in your phone’s Settings.</Muted>}
      </Card>
      <Card style={{ paddingVertical: 3 }}>
        <Item icon="lock" label="Privacy policy" right="out" onPress={() => open('/privacy')} /><Line inset={50} />
        <Item icon="doc" label="Terms of service" right="out" onPress={() => open('/terms')} />
      </Card>
      <Muted size={13} style={{ textAlign: 'center' }}>{[email, `version ${APP_VERSION}`].filter(Boolean).join(', ')}</Muted>
    </Screen>
  )
}
