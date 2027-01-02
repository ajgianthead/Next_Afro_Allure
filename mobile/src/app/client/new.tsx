import { router } from 'expo-router'
import { useState } from 'react'
import { Button, Field, Problem, Screen } from '@/components/ui'
import { useSend } from '@/lib/data'
import type { Client } from '@/lib/types'

export default function NewClient() {
  const [c, setC] = useState({ firstName: '', lastName: '', email: '', phone: '' })
  const { send, busy, error } = useSend()
  const put = (k: keyof typeof c) => (v: string) => setC(x => ({ ...x, [k]: v }))
  const save = async () => { const made = await send<Client>('/clients', c); if (made) router.replace(made.id ? `/client/${made.id}` : '/clients') }
  return (
    <Screen title="New client" footer={<Button label="Save client" kind="coral" disabled={!c.firstName.trim()} busy={!!busy} onPress={save} style={{ flex: 1 }} />}>
      <Problem message={error} />
      <Field label="First name" value={c.firstName} onChangeText={put('firstName')} autoCapitalize="words" />
      <Field label="Last name" value={c.lastName} onChangeText={put('lastName')} autoCapitalize="words" />
      <Field label="Email" value={c.email} onChangeText={put('email')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field label="Phone" value={c.phone} onChangeText={put('phone')} keyboardType="phone-pad" />
    </Screen>
  )
}
