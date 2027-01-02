import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { minuteClock } from '@/lib/hours'
import { C } from '@/lib/theme'
import type { Span } from '@/lib/types'
import { Button, Chip, Grow, Muted, Row, Segments, Sheet, T } from './ui'

const QUARTERS = [0, 15, 30, 45]

/** A time of day. `end` is for when something ends: 12 AM then means midnight, the end of the day. */
function TimeField({ label, value, onChange, end }: { label: string; value: number; onChange: (m: number) => void; end?: boolean }) {
  const [open, setOpen] = useState(false)
  const m = value % 1440, hour = Math.floor(m / 60), minute = m % 60
  const set = (h: number, min: number) => { const next = h * 60 + min; onChange(next === 0 && end ? 1440 : next) }
  const half = hour < 12 ? 'AM' : 'PM'
  // Keeps an unusual time, like 9:05, on show until another is picked.
  const minutes = QUARTERS.includes(minute) ? QUARTERS : [...QUARTERS, minute].sort((a, b) => a - b)
  return (
    <Grow style={{ gap: 7 }}>
      <T size={14} w={600}>{label}</T>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}, ${minuteClock(value)}`} accessibilityHint="Changes the time"
        style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: C.sand, borderRadius: 10, backgroundColor: C.white, paddingHorizontal: 14, opacity: pressed ? 0.7 : 1 })}><T size={16} w={500}>{minuteClock(value)}</T></Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={`${label} ${minuteClock(value)}`}>
        <Segments value={half} onChange={h => set((hour % 12) + (h === 'PM' ? 12 : 0), minute)} options={[{ value: 'AM', label: 'AM' }, { value: 'PM', label: 'PM' }]} />
        <Muted>Hour</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{Array.from({ length: 12 }, (_, i) => (i === 0 ? 12 : i)).map(h => <Chip key={h} label={String(h)} on={(hour % 12 || 12) === h} onPress={() => set((h % 12) + (half === 'PM' ? 12 : 0), minute)} style={{ width: '15%', flexGrow: 1, paddingHorizontal: 0 }} />)}</View>
        <Muted>Minutes</Muted>
        <Row gap={6}>{minutes.map(x => <Chip key={x} label={`:${String(x).padStart(2, '0')}`} on={minute === x} onPress={() => set(hour, x)} style={{ flex: 1, paddingHorizontal: 0 }} />)}</Row>
        <Button label="Done" onPress={() => setOpen(false)} />
      </Sheet>
    </Grow>
  )
}

/** From and To, side by side. Starting later than the end moves the end along, keeping the same length. */
export const SpanFields = ({ span, onChange }: { span: Span; onChange: (s: Span) => void }) => (
  <Row gap={10} style={{ alignItems: 'flex-start' }}>
    <TimeField label="From" value={span[0]} onChange={a => onChange([a, a < span[1] ? span[1] : Math.min(1440, a + Math.max(15, span[1] - span[0]))])} /><TimeField label="To" end value={span[1]} onChange={b => onChange([span[0], b])} />
  </Row>
)
