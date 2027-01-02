import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold'
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold'
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as WebBrowser from 'expo-web-browser'
import { useEffect } from 'react'
import { View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { LockProvider } from '@/components/Lock'
import { Button, Muted, Spinner, Title } from '@/components/ui'
import { AlertsProvider } from '@/lib/alerts'
import { APP_VERSION, SITE } from '@/lib/config'
import { isOlder } from '@/lib/format'
import { SessionProvider, useSession } from '@/lib/session'
import { C } from '@/lib/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fonts, fontProblem] = useFonts({ Fraunces_600SemiBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })
  if (!fonts && !fontProblem) return null
  return <SafeAreaProvider><SessionProvider><StatusBar style="dark" /><Screens /></SessionProvider></SafeAreaProvider>
}

function Screens() {
  const { state, retry, signOut } = useSession()
  useEffect(() => { if (state.at !== 'loading') void SplashScreen.hideAsync() }, [state.at])

  if (state.at === 'loading') return <View style={{ flex: 1, backgroundColor: C.cream, justifyContent: 'center' }}><Spinner /></View>
  if (state.at === 'problem') {
    return state.noBusiness
      ? <Notice title="This isn’t a business account" body="The app is for businesses on AfroAllure. Sign in with the email you use for your business dashboard." action="Use another account" onAction={signOut} />
      : <Notice title="We couldn’t load your day" body={state.message} action="Try again" onAction={retry} onSignOut={signOut} />
  }
  if (state.at === 'ready') {
    if (isOlder(APP_VERSION, state.account.minAppVersion)) return <Notice title="Time for an update" body="This version of the app no longer works with AfroAllure. Update it to carry on." action="Check again" onAction={retry} onSignOut={signOut} />
    if (state.account.needsTerms) {
      const open = async () => { await WebBrowser.openBrowserAsync(`${SITE}/dashboard`); retry() }
      return <Notice title="Our terms have changed" body="Read and agree to the new terms on the AfroAllure website, then come back here." action="Open AfroAllure" onAction={open} onSignOut={signOut} extra={<Button label="I’ve agreed" kind="line" onPress={retry} />} />
    }
  }

  const signedIn = state.at === 'ready'
  return (
    <LockProvider on={signedIn}><AlertsProvider on={signedIn}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.cream } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="requests" />
        <Stack.Screen name="new-appointment" />
        <Stack.Screen name="appointment/[id]/index" />
        <Stack.Screen name="appointment/[id]/move" />
        <Stack.Screen name="appointment/[id]/pay" />
        <Stack.Screen name="appointment/[id]/refund" />
        <Stack.Screen name="client/[id]" />
        <Stack.Screen name="client/new" />
        <Stack.Screen name="block-time" />
        <Stack.Screen name="availability/index" />
        <Stack.Screen name="availability/[day]" />
        <Stack.Screen name="services" />
        <Stack.Screen name="service/[id]" />
        <Stack.Screen name="openings/index" />
        <Stack.Screen name="openings/preview" />
        <Stack.Screen name="earnings" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="settings" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}><Stack.Screen name="sign-in" options={{ animation: 'fade' }} /></Stack.Protected>
    </Stack></AlertsProvider></LockProvider>
  )
}

/** A full-screen message for when the app can't carry on by itself. */
function Notice({ title, body, action, onAction, onSignOut, extra }: { title: string; body: string; action: string; onAction: () => void; onSignOut?: () => void; extra?: React.ReactNode }) {
  const inset = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: C.cream, justifyContent: 'center', paddingHorizontal: 24, paddingBottom: inset.bottom, gap: 12 }}>
      <Title size={31}>{title}</Title><Muted size={16} style={{ marginBottom: 14 }}>{body}</Muted>
      <Button label={action} kind="coral" onPress={onAction} />{extra}{onSignOut && <Button label="Sign out" kind="ghost" onPress={onSignOut} />}
    </View>
  )
}
