import { router } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { useLoad } from '@/lib/data'
import { setBadge } from '@/lib/push'
import { C } from '@/lib/theme'
import type { Notifications } from '@/lib/types'
import { IconButton } from './ui'

export function Bell() {
  const unread = useLoad<Notifications>('/notifications').data?.unread
  useEffect(() => { if (unread !== undefined) void setBadge(unread) }, [unread])
  return (
    <View>
      <IconButton icon="bell" label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />
      {!!unread && <View pointerEvents="none" style={{ position: 'absolute', top: 7, right: 8, width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: C.white, backgroundColor: C.coral }} />}
    </View>
  )
}
