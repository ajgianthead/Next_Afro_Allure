import { router, Tabs } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/Icon'
import { Button, Card, Item, Line, Sheet, T } from '@/components/ui'
import { C } from '@/lib/theme'

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Today', icon: 'home' }, calendar: { label: 'Calendar', icon: 'cal' }, clients: { label: 'Clients', icon: 'users' }, more: { label: 'More', icon: 'more' },
}

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0]

function Bar({ state, emitter, navigateToTab }: BarProps) {
  const inset = useSafeAreaInsets()
  const [adding, setAdding] = useState(false)
  const go = (path: '/new-appointment' | '/client/new' | '/block-time' | '/openings') => { setAdding(false); router.push(path) }

  const tab = (name: string) => {
    const i = state.routes.findIndex(r => r.name === name), route = state.routes[i], on = state.index === i, t = TABS[name]
    if (!route) return null
    const press = () => {
      const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
      if (!on && !e.defaultPrevented) navigateToTab(route.key)
    }
    return (
      <Pressable key={name} onPress={press} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 50 }}>
        <Icon name={t.icon} size={23} width={on ? 2.3 : 1.7} color={on ? C.ink : C.warm} />
        <T size={12} w={on ? 700 : 500} color={on ? C.ink : C.warm} lines={1}>{t.label}</T>
      </Pressable>
    )
  }

  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.sand, paddingTop: 11, paddingHorizontal: 10, paddingBottom: Math.max(inset.bottom, 10) }}>
      {tab('index')}{tab('calendar')}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Pressable onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel="Add" style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, marginTop: -4, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}><Icon name="plus" size={27} width={2.2} /></Pressable>
      </View>
      {tab('clients')}{tab('more')}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add">
        <Card style={{ paddingVertical: 3 }}>
          <Item icon="cal" label="Appointment" sub="Book a client yourself" onPress={() => go('/new-appointment')} /><Line inset={50} />
          <Item icon="coffee" label="Blocked time" sub="A break, errand or day off" onPress={() => go('/block-time')} /><Line inset={50} />
          <Item icon="users" label="Client" sub="Save someone new" onPress={() => go('/client/new')} /><Line inset={50} />
          <Item icon="image" label="Openings post" sub="Share your free times" onPress={() => go('/openings')} />
        </Card>
        <Button label="Close" kind="line" onPress={() => setAdding(false)} />
      </Sheet>
    </View>
  )
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={p => <Bar {...p} />}>
      <Tabs.Screen name="index" /><Tabs.Screen name="calendar" /><Tabs.Screen name="clients" /><Tabs.Screen name="more" />
    </Tabs>
  )
}
