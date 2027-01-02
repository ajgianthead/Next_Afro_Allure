import * as WebBrowser from 'expo-web-browser'
import { router } from 'expo-router'
import { useState } from 'react'
import { Share } from 'react-native'
import { Button, Card, Item, Line, Muted, Screen, Sheet, T, Tan, Title } from '@/components/ui'
import { APP_VERSION, SITE } from '@/lib/config'
import { useAccount, useSession } from '@/lib/session'

export default function More() {
  const { business, email, features } = useAccount()
  const { signOut } = useSession()
  const [leaving, setLeaving] = useState(false)
  const open = (url: string) => void WebBrowser.openBrowserAsync(url)
  return (
    <Screen tab>
      <Title size={29}>More</Title>
      <Tan><Title size={24}>{business.name}</Title>{!!email && <T size={14} color="#5E4A2C" style={{ marginTop: 4 }}>{email}</T>}</Tan>
      <Card style={{ paddingVertical: 3 }}>
        <Item icon="image" label="Share openings" onPress={() => router.push('/openings')} /><Line inset={50} />
        <Item icon="clock" label="Availability" onPress={() => router.push('/availability')} /><Line inset={50} />
        <Item icon="scissors" label="Services" onPress={() => router.push('/services')} />
        {features.payments && <><Line inset={50} /><Item icon="dollar" label="Earnings" onPress={() => router.push('/earnings')} /></>}
      </Card>
      <Card style={{ paddingVertical: 3 }}>
        <Item icon="share" label="Share your booking link" sub="Let clients book themselves" onPress={() => void Share.share({ message: business.bookingUrl }).catch(() => {})} /><Line inset={50} />
        <Item icon="globe" label="See your booking page" sub="The way clients see it" right="out" onPress={() => open(business.bookingUrl)} />
      </Card>
      <Card style={{ paddingVertical: 3 }}>
        <Item icon="doc" label="Privacy policy" right="out" onPress={() => open(`${SITE}/privacy`)} /><Line inset={50} />
        <Item icon="doc" label="Terms of service" right="out" onPress={() => open(`${SITE}/terms`)} />
      </Card>
      <Button label="Sign out" kind="line" onPress={() => setLeaving(true)} />
      <Muted size={13} style={{ textAlign: 'center' }}>{`AfroAllure ${APP_VERSION}`}</Muted>
      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Sign out?">
        <Muted size={15.5}>This signs you out on this phone only. The website stays signed in.</Muted>
        <Button label="Sign out" kind="red" onPress={() => { setLeaving(false); void signOut() }} />
        <Button label="Stay signed in" onPress={() => setLeaving(false)} />
      </Sheet>
    </Screen>
  )
}
