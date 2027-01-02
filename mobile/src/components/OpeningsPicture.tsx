import { DateTime } from 'luxon'
import type { Ref } from 'react'
import { Image, Text, View, type TextStyle, type ViewInstance } from 'react-native'
import { GAP, LINE, SHAPES, type Row, type Shape } from '@/lib/openings'
import { FONT } from '@/lib/theme'
import type { Openings } from '@/lib/types'

/** Black or white, whichever reads better on a colour. */
function inkOn(hex: string) {
  const m = /^#?([0-9a-f]{6})/i.exec(hex)
  if (!m) return '#0F0E0E'
  const [r, g, b] = [0, 2, 4].map(i => { const v = parseInt(m[1].slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#0F0E0E' : '#FFFFFF'
}

/** One picture of open times in the business's colours. The phone's text size doesn't change it. */
export function OpeningsPicture({ ref, rows, shape, width, title, name, data, onLogo, logo }: { ref: Ref<ViewInstance>; rows: Row[]; shape: Shape; width: number; title: string; name: string; data: Openings; logo: boolean; onLogo: (ok: boolean) => void }) {
  const s = SHAPES[shape], u = width / 360, { look } = data
  const Words = ({ children, size, font, style, lines = 1 }: { children: string; size: number; font: string; style?: TextStyle; lines?: number }) => (
    <Text allowFontScaling={false} numberOfLines={lines} style={[{ fontFamily: font, fontSize: size * u, lineHeight: size * u * 1.2, color: look.text }, style]}>{children}</Text>
  )
  return (
    <View ref={ref} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={`${title}. ${rows.map(r => `${DateTime.fromISO(r.date).toFormat('cccc, LLLL d')}: ${r.lines.join(', ')}`).join('. ')}`}
      style={{ width, height: s.height * u, backgroundColor: look.background, paddingHorizontal: 26 * u, paddingTop: s.top * u, paddingBottom: s.bottom * u }}>
      <View style={{ height: 24 * u, flexDirection: 'row', alignItems: 'center', gap: 8 * u, marginBottom: 6 * u }}>
        {logo && !!look.logoUrl && <Image source={{ uri: look.logoUrl }} resizeMode="contain" onLoad={() => onLogo(true)} onError={() => onLogo(false)} style={{ width: 24 * u, height: 24 * u, borderRadius: 4 * u }} />}
        <Words size={14} font={FONT[600]} style={{ flex: 1 }}>{name}</Words>
      </View>
      <Words size={s.title} font={FONT.serif} lines={s.titleLines} style={{ letterSpacing: -0.4 * u }}>{title}</Words>
      <View style={{ flex: 1, marginTop: 8 * u, overflow: 'hidden' }}>
        {rows.map((r, i) => (
          <View key={`${r.date}-${i}`} style={{ flexDirection: 'row', paddingVertical: (GAP / 2) * u - 0.5, borderTopWidth: 1, borderTopColor: look.text + '33' }}>
            <Words size={15.5} font={FONT[700]} style={{ width: 84 * u, lineHeight: LINE * u }}>{DateTime.fromISO(r.date).toFormat('ccc d')}</Words>
            <View style={{ flex: 1 }}>{r.lines.map(l => <Words key={l} size={15} font={FONT[500]} style={{ lineHeight: LINE * u }}>{l}</Words>)}</View>
          </View>
        ))}
      </View>
      <Words size={11.5} font={FONT[500]} style={{ textAlign: 'center', marginBottom: 6 * u }}>{data.services}</Words>
      <View style={{ height: 38 * u, borderRadius: 9 * u, backgroundColor: look.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 * u }}>
        <Words size={13} font={FONT[600]} style={{ color: inkOn(look.accent) }}>{data.link}</Words>
      </View>
    </View>
  )
}
