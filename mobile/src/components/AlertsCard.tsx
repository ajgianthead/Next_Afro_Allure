import { useState } from 'react'
import { Linking } from 'react-native'
import { useAlerts } from '@/lib/alerts'
import { getPref, setPref } from '@/lib/prefs'
import { Icon } from './Icon'
import { Button, Card, Grow, Muted, Row, T } from './ui'

/** Offers alerts to someone who hasn't turned them on. With `once`, "Not now" hides it for good. */
export function AlertsCard({ once }: { once?: boolean }) {
  const { state, turnOn } = useAlerts()
  const [asked, setAsked] = useState(() => !!once && getPref('alerts-asked'))
  const [busy, setBusy] = useState(false)
  if (!state || state === 'on' || asked) return null
  const done = () => { if (once) { setPref('alerts-asked', true); setAsked(true) } }
  const go = async () => {
    if (state === 'blocked') return void Linking.openSettings()
    setBusy(true)
    await turnOn().catch(() => null)
    setBusy(false); done()
  }
  return (
    <Card>
      <Row gap={12} style={{ alignItems: 'flex-start' }}><Icon name="bell" size={21} /><Grow><T size={15.5} w={600}>Know the moment you’re booked</T>
        <Muted style={{ marginTop: 2 }}>{state === 'blocked' ? 'Alerts are off for AfroAllure in your phone’s Settings.' : 'Get an alert for new bookings, changes and payments.'}</Muted></Grow></Row>
      <Row style={{ marginTop: 12 }}>{once && <Button label="Not now" kind="line" onPress={done} style={{ flex: 1 }} />}<Button label={state === 'blocked' ? 'Open Settings' : 'Turn on alerts'} busy={busy} onPress={go} style={{ flex: 1 }} /></Row>
    </Card>
  )
}
