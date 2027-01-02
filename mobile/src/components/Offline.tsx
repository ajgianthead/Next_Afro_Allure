import { DateTime } from 'luxon'
import { View } from 'react-native'
import { clock, dayName } from '@/lib/format'
import { C } from '@/lib/theme'
import { Icon } from './Icon'
import { Card, Grow, Muted, Row, T } from './ui'

export function OfflineBanner({ at, tz }: { at: number; tz: string }) {
  const d = DateTime.fromMillis(at, { zone: tz }), today = d.hasSame(DateTime.now().setZone(tz), 'day')
  return (
    <View accessibilityLiveRegion="polite" accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.ink, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
      <Icon name="cloud" size={21} color={C.white} />
      <Grow><T size={14.5} w={600} color={C.white}>You’re offline</T><T size={13.5} color="#CFC6B8">{`Showing your schedule from ${today ? '' : `${dayName(d)}, `}${clock(d)}`}</T></Grow>
    </View>
  )
}

export const OfflineNote = () => (
  <Card><Row gap={12}><Icon name="lock" size={20} color={C.warm} /><Grow><Muted size={14.5}>You can look, but not make changes, until you’re back online. This prevents double bookings.</Muted></Grow></Row></Card>
)
