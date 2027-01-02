import * as WebBrowser from 'expo-web-browser'
import { useRef, useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, ScrollView, View, type TextInputInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Field, Muted, Problem, Title } from '@/components/ui'
import { SITE } from '@/lib/config'
import { supabase } from '@/lib/supabase'
import { C } from '@/lib/theme'

export default function SignIn() {
  const inset = useSafeAreaInsets()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const passwordBox = useRef<TextInputInstance>(null)

  const signIn = async () => {
    if (busy) return
    if (!email.trim() || !password) return setProblem('Enter your email and password.')
    setBusy(true)
    setProblem(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (!error) return
    if (error.code === 'invalid_credentials') setProblem('That email and password don’t match. Check them and try again.')
    else if (error.code === 'email_not_confirmed') setProblem('Confirm your email first. We sent you a link when you signed up.')
    else if (error.status === 429) setProblem('Too many tries. Wait a minute and try again.')
    else setProblem('Couldn’t sign you in. Check your connection and try again.')
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: inset.top + 52, paddingBottom: inset.bottom + 24 }}>
        <Image source={require('../../assets/logo.png')} accessibilityLabel="AfroAllure" resizeMode="contain" style={{ width: 206, height: 46 }} />
        <Title size={39} style={{ marginTop: 56 }}>{'Your day,\nin your hand.'}</Title>
        <Muted size={16} style={{ marginTop: 14 }}>Sign in with your AfroAllure business account.</Muted>
        <View style={{ gap: 16, marginTop: 32 }}>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordBox.current?.focus()} />
          <Field label="Password" ref={passwordBox} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={signIn} />
          <Problem message={problem} />
          <Button label="Sign in" kind="coral" busy={busy} onPress={signIn} style={{ marginTop: 4 }} />
          <Button label="Forgot password?" kind="ghost" onPress={() => void WebBrowser.openBrowserAsync(`${SITE}/forgot-password`)} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
